import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Upload, Loader2, ArrowRight, CheckCircle, AlertCircle } from 'lucide-react';
import { getProject, uploadVideo } from '../api/project';
import { startAnalysis, getAnalysisStatus } from '../api/analysis';
import { useProjectStore } from '../stores/projectStore';

const STAGE_LABELS: Record<string, string> = {
  probe: '探测视频信息',
  extract: '提取音频 & 场景检测',
  subtitles: '语音转文字',
  beats: '节拍检测',
  vision: '画面分析',
  assemble: 'AI 结构解析',
  done: '分析完成',
};

export default function AnalysisPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentProject, setCurrentProject, loading, setLoading, error, setError } = useProjectStore();
  const [uploadProgress, setUploadProgress] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisStages, setAnalysisStages] = useState<{ name: string; status: string; progress: number }[]>([]);
  const [currentStage, setCurrentStage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (id) loadProject(id);
    return () => {
      eventSourceRef.current?.close();
    };
  }, [id]);

  async function loadProject(projectId: string) {
    setLoading(true);
    try {
      const res = await getProject(projectId);
      setCurrentProject(res.data || null);
    } catch (err: any) {
      setError(err.error || '加载项目失败');
    } finally {
      setLoading(false);
    }
  }

  async function handleUpload(file: File) {
    if (!id) return;
    setLoading(true);
    setUploadProgress(0);
    try {
      const res = await uploadVideo(id, file, setUploadProgress);
      setCurrentProject(res.data || null);
    } catch (err: any) {
      setError(err.error || '上传失败');
    } finally {
      setLoading(false);
    }
  }

  function connectSSE(projectId: string, jobId: string) {
    eventSourceRef.current?.close();
    const es = new EventSource(`/api/projects/${projectId}/analysis/stream?jobId=${jobId}`);

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setCurrentStage(data.currentStage || '');
        setAnalysisStages(data.stages || []);

        if (data.status === 'completed') {
          setAnalyzing(false);
          es.close();
          loadProject(projectId);
        } else if (data.status === 'error') {
          setAnalyzing(false);
          setError(data.error || '分析出错');
          es.close();
        }
      } catch {}
    };

    es.onerror = () => {
      es.close();
      // Fall back to polling
      startPolling(projectId);
    };

    eventSourceRef.current = es;
  }

  function startPolling(projectId: string) {
    const poll = setInterval(async () => {
      try {
        const res = await getAnalysisStatus(projectId);
        if (res.data?.status === 'completed' || res.data?.status === 'analyzed') {
          clearInterval(poll);
          setAnalyzing(false);
          loadProject(projectId);
        } else if (res.data?.status === 'error') {
          clearInterval(poll);
          setAnalyzing(false);
          setError('分析出错');
        }
      } catch {}
    }, 3000);

    setTimeout(() => {
      clearInterval(poll);
      if (analyzing) {
        setAnalyzing(false);
        loadProject(projectId);
      }
    }, 120000);
  }

  async function handleAnalyze() {
    if (!id) return;
    setAnalyzing(true);
    setError(null);
    setAnalysisStages([]);
    setCurrentStage('probe');
    try {
      const res = await startAnalysis(id);
      if (res.data?.jobId) {
        connectSSE(id, res.data.jobId);
      }
    } catch (err: any) {
      setError(err.error || '分析启动失败');
      setAnalyzing(false);
    }
  }

  if (loading && !currentProject) {
    return <div className="text-center py-12 text-slate-400">加载中...</div>;
  }

  if (!currentProject) {
    return <div className="text-center py-12 text-slate-400">项目不存在</div>;
  }

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => navigate('/')} className="text-slate-400 hover:text-white transition">
          &larr; 返回
        </button>
        <h1 className="text-xl font-bold text-white">{currentProject.name}</h1>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-900/50 border border-red-700 rounded-lg text-red-300 flex items-center gap-2">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      {/* Step 1: Upload */}
      <div className="bg-slate-800 border border-slate-700 rounded-lg p-6 mb-6">
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-full bg-primary-600 text-white text-sm flex items-center justify-center">1</span>
          上传样例视频
        </h2>

        {currentProject.sampleVideo ? (
          <div className="flex gap-4">
            <div className="w-64 aspect-video bg-slate-900 rounded-lg overflow-hidden flex-shrink-0">
              {currentProject.sampleVideo.thumbnailPath ? (
                <img
                  src={`/data/projects/${currentProject.id}/${currentProject.sampleVideo.thumbnailPath}`}
                  alt=""
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Upload size={32} className="text-slate-600" />
                </div>
              )}
            </div>
            <div className="flex-1">
              <p className="text-white font-medium">{currentProject.sampleVideo.filename}</p>
              <div className="mt-2 grid grid-cols-2 gap-2 text-sm text-slate-400">
                <div>时长: {currentProject.sampleVideo.duration.toFixed(1)}s</div>
                <div>分辨率: {currentProject.sampleVideo.width}x{currentProject.sampleVideo.height}</div>
                <div>帧率: {currentProject.sampleVideo.fps}fps</div>
                <div>编码: {currentProject.sampleVideo.codec}</div>
              </div>
              <div className="mt-3 flex items-center gap-2 text-green-400">
                <CheckCircle size={16} />
                <span className="text-sm">上传成功</span>
              </div>
            </div>
          </div>
        ) : (
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              onChange={e => e.target.files?.[0] && handleUpload(e.target.files[0])}
              className="hidden"
            />
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-600 rounded-lg p-8 text-center cursor-pointer hover:border-primary-500 transition"
            >
              <Upload size={32} className="mx-auto text-slate-500 mb-3" />
              <p className="text-slate-300">点击上传或拖拽视频文件到此处</p>
              <p className="text-slate-500 text-sm mt-1">支持 MP4、MOV、AVI、MKV、WebM，最大 500MB</p>
            </div>
            {uploadProgress > 0 && (
              <div className="mt-3">
                <div className="flex justify-between text-sm text-slate-400 mb-1">
                  <span>上传中...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                  <div className="h-full bg-primary-500 transition-all" style={{ width: `${uploadProgress}%` }} />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Step 2: Analyze */}
      <div className="bg-slate-800 border border-slate-700 rounded-lg p-6 mb-6">
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <span className={`w-7 h-7 rounded-full text-white text-sm flex items-center justify-center ${
            ['analyzed', 'editing', 'completed'].includes(currentProject.status) ? 'bg-green-600' : 'bg-slate-600'
          }`}>2</span>
          分析视频结构
        </h2>

        {!currentProject.sampleVideo ? (
          <p className="text-slate-500">请先上传样例视频</p>
        ) : ['analyzed', 'editing', 'completed'].includes(currentProject.status) ? (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-green-400">
              <CheckCircle size={16} />
              <span>分析完成</span>
            </div>
            <button
              onClick={() => navigate(`/project/${id}/structure`)}
              className="flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-500 text-white rounded-lg transition"
            >
              查看结构 <ArrowRight size={16} />
            </button>
          </div>
        ) : analyzing ? (
          <div className="space-y-3">
            {analysisStages.length > 0 ? analysisStages.map(stage => (
              <div key={stage.name} className="flex items-center gap-3">
                {stage.status === 'completed' ? (
                  <CheckCircle size={16} className="text-green-400 flex-shrink-0" />
                ) : stage.status === 'running' ? (
                  <Loader2 size={16} className="text-primary-400 animate-spin flex-shrink-0" />
                ) : stage.status === 'error' ? (
                  <AlertCircle size={16} className="text-red-400 flex-shrink-0" />
                ) : (
                  <div className="w-4 h-4 rounded-full border border-slate-600 flex-shrink-0" />
                )}
                <span className={`text-sm ${
                  stage.status === 'completed' ? 'text-green-400' :
                  stage.status === 'running' ? 'text-white' :
                  stage.status === 'error' ? 'text-red-400' : 'text-slate-500'
                }`}>
                  {STAGE_LABELS[stage.name] || stage.name}
                </span>
                {stage.status === 'running' && stage.progress > 0 && (
                  <span className="text-xs text-slate-400">{stage.progress}%</span>
                )}
              </div>
            )) : (
              <div className="flex items-center gap-3 text-primary-400">
                <Loader2 size={20} className="animate-spin" />
                <span>{STAGE_LABELS[currentStage] || '分析中...'}</span>
              </div>
            )}
          </div>
        ) : (
          <button
            onClick={handleAnalyze}
            className="px-6 py-2 bg-primary-600 hover:bg-primary-500 text-white rounded-lg transition"
          >
            开始分析
          </button>
        )}
      </div>

      {/* Step 3: Next steps */}
      {['analyzed', 'editing', 'completed'].includes(currentProject.status) && (
        <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
          <h2 className="text-lg font-semibold text-white mb-4">下一步</h2>
          <div className="flex gap-3">
            <button
              onClick={() => navigate(`/project/${id}/structure`)}
              className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition"
            >
              查看/编辑结构
            </button>
            <button
              onClick={() => navigate(`/project/${id}/editor`)}
              className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition"
            >
              时间线编辑器
            </button>
            <button
              onClick={() => navigate(`/project/${id}/compose`)}
              className="px-4 py-2 bg-primary-600 hover:bg-primary-500 text-white rounded-lg transition"
            >
              合成视频
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
