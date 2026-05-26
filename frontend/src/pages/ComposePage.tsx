import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Play, Download, Loader2, CheckCircle, AlertCircle } from 'lucide-react';
import { getProject } from '../api/project';
import { getTimeline } from '../api/ai';
import { startComposition } from '../api/composition';
import { useProjectStore } from '../stores/projectStore';
import { secondsToTimecode } from '@video-engine/shared';
import api from '../api/client';

export default function ComposePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentProject, setCurrentProject, timeline, setTimeline, setLoading, setError, error } = useProjectStore();
  const [composing, setComposing] = useState(false);
  const [composeProgress, setComposeProgress] = useState('');
  const [outputs, setOutputs] = useState<{ filename: string; url: string }[]>([]);

  useEffect(() => {
    if (id) {
      loadProject(id);
      loadTimeline(id);
      loadOutputs(id);
    }
  }, [id]);

  async function loadProject(projectId: string) {
    try {
      const res = await getProject(projectId);
      setCurrentProject(res.data || null);
    } catch {}
  }

  async function loadTimeline(projectId: string) {
    try {
      const res = await getTimeline(projectId);
      setTimeline(res.data || null);
    } catch {}
  }

  async function loadOutputs(projectId: string) {
    try {
      const res: any = await api.get(`/projects/${projectId}/outputs`);
      setOutputs(res.data || []);
    } catch {}
  }

  async function handleCompose() {
    if (!id) return;
    setComposing(true);
    setComposeProgress('正在合成视频...');
    try {
      await startComposition(id);
      const poll = setInterval(async () => {
        try {
          const res = await getProject(id);
          if (res.data?.status === 'completed') {
            clearInterval(poll);
            setComposing(false);
            setComposeProgress('合成完成！');
            setCurrentProject(res.data);
            loadOutputs(id);
          } else if (res.data?.status === 'error') {
            clearInterval(poll);
            setComposing(false);
            setComposeProgress('合成失败');
          }
        } catch {}
      }, 2000);

      setTimeout(() => {
        clearInterval(poll);
        if (composing) {
          setComposing(false);
          loadProject(id);
          loadOutputs(id);
        }
      }, 120000);
    } catch (err: any) {
      setError(err.error || '合成失败');
      setComposing(false);
    }
  }

  function getStatusIcon() {
    if (!currentProject) return null;
    switch (currentProject.status) {
      case 'completed':
        return <CheckCircle size={20} className="text-green-400" />;
      case 'error':
        return <AlertCircle size={20} className="text-red-400" />;
      case 'composing':
        return <Loader2 size={20} className="text-primary-400 animate-spin" />;
      default:
        return null;
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(`/project/${id}/editor`)} className="text-slate-400 hover:text-white">
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-xl font-bold text-white">视频合成</h1>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-900/50 border border-red-700 rounded-lg text-red-300">{error}</div>
      )}

      <div className="grid grid-cols-2 gap-6">
        {/* Left: Original video preview */}
        <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
          <h2 className="text-sm font-medium text-slate-400 mb-3">原始样例</h2>
          {currentProject?.sampleVideo ? (
            <div>
              <div className="aspect-video bg-slate-900 rounded-lg overflow-hidden mb-3">
                {currentProject.sampleVideo.thumbnailPath && (
                  <img
                    src={`/data/projects/${currentProject.id}/${currentProject.sampleVideo.thumbnailPath}`}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <p className="text-sm text-slate-300">{currentProject.sampleVideo.filename}</p>
              <p className="text-xs text-slate-500">
                {currentProject.sampleVideo.width}x{currentProject.sampleVideo.height} | {currentProject.sampleVideo.duration.toFixed(1)}s
              </p>
            </div>
          ) : (
            <p className="text-slate-500">无样例视频</p>
          )}
        </div>

        {/* Right: Output preview */}
        <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
          <h2 className="text-sm font-medium text-slate-400 mb-3">生成结果</h2>
          <div className="aspect-video bg-slate-900 rounded-lg overflow-hidden mb-3 flex items-center justify-center">
            {composing ? (
              <div className="text-center">
                <Loader2 size={32} className="text-primary-400 animate-spin mx-auto mb-2" />
                <p className="text-sm text-slate-400">{composeProgress}</p>
              </div>
            ) : outputs.length > 0 ? (
              <video
                src={outputs[outputs.length - 1].url}
                controls
                className="w-full h-full object-contain"
              />
            ) : currentProject?.status === 'completed' ? (
              <div className="text-center">
                <CheckCircle size={32} className="text-green-400 mx-auto mb-2" />
                <p className="text-sm text-slate-400">合成完成</p>
              </div>
            ) : (
              <div className="text-center">
                <Play size={32} className="text-slate-600 mx-auto mb-2" />
                <p className="text-sm text-slate-500">等待合成</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Timeline summary */}
      {timeline && (
        <div className="mt-6 bg-slate-800 border border-slate-700 rounded-lg p-6">
          <h2 className="text-sm font-medium text-slate-400 mb-3">时间线概览</h2>
          <div className="flex gap-4 text-sm text-slate-300 mb-3">
            <span>时长: {secondsToTimecode(timeline.duration)}</span>
            <span>轨道: {timeline.tracks.length}</span>
            <span>片段: {timeline.tracks.reduce((sum, t) => sum + t.segments.length, 0)}</span>
          </div>
          <div className="flex rounded-lg overflow-hidden h-8">
            {timeline.tracks.find(t => t.type === 'video')?.segments.map(seg => (
              <div
                key={seg.id}
                className="h-full"
                style={{
                  width: `${((seg.endTime - seg.startTime) / timeline.duration) * 100}%`,
                  backgroundColor: '#3b82f6',
                  opacity: 0.7,
                }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Compose controls */}
      <div className="mt-6 bg-slate-800 border border-slate-700 rounded-lg p-6">
        <h2 className="text-lg font-semibold text-white mb-4">合成设置</h2>
        <div className="grid grid-cols-3 gap-4 mb-6 text-sm">
          <div>
            <label className="text-slate-400 block mb-1">分辨率</label>
            <div className="text-white">{timeline?.resolution.width}x{timeline?.resolution.height}</div>
          </div>
          <div>
            <label className="text-slate-400 block mb-1">帧率</label>
            <div className="text-white">{timeline?.fps}fps</div>
          </div>
          <div>
            <label className="text-slate-400 block mb-1">状态</label>
            <div className="flex items-center gap-2 text-white">
              {getStatusIcon()}
              {currentProject?.status === 'completed' ? '已完成' :
               currentProject?.status === 'composing' ? '合成中...' :
               currentProject?.status === 'error' ? '出错' : '待合成'}
            </div>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={handleCompose}
            disabled={composing || !timeline}
            className="flex items-center gap-2 px-6 py-2 bg-primary-600 hover:bg-primary-500 disabled:bg-slate-600 disabled:cursor-not-allowed text-white rounded-lg transition"
          >
            {composing ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
            {composing ? '合成中...' : '开始合成'}
          </button>
        </div>
      </div>

      {/* Output files */}
      {outputs.length > 0 && (
        <div className="mt-6 bg-slate-800 border border-slate-700 rounded-lg p-6">
          <h2 className="text-lg font-semibold text-white mb-4">输出文件</h2>
          <div className="space-y-2">
            {outputs.map(output => (
              <div key={output.filename} className="flex items-center justify-between p-3 bg-slate-900 rounded-lg">
                <span className="text-slate-300">{output.filename}</span>
                <a
                  href={output.url}
                  download
                  className="flex items-center gap-1 px-3 py-1.5 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm transition"
                >
                  <Download size={14} />
                  下载
                </a>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
