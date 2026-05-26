import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Edit3, Save, X } from 'lucide-react';
import { getStructure, updateStructure } from '../api/analysis';
import { useProjectStore } from '../stores/projectStore';
import { secondsToTimecode } from '@video-engine/shared';
import type { StructuralPattern, StructureSegment, SegmentType } from '@video-engine/shared';

const SEGMENT_COLORS: Record<SegmentType, string> = {
  hook: '#ef4444',
  problem: '#f97316',
  transition: '#a855f7',
  'product-show': '#22c55e',
  proof: '#06b6d4',
  explanation: '#3b82f6',
  comparison: '#eab308',
  benefit: '#14b8a6',
  urgency: '#f43f5e',
  cta: '#ec4899',
  branding: '#8b5cf6',
  outro: '#64748b',
};

const SEGMENT_LABELS: Record<SegmentType, string> = {
  hook: '开头Hook',
  problem: '痛点问题',
  transition: '转场',
  'product-show': '产品展示',
  proof: '社会证明',
  explanation: '功能讲解',
  comparison: '对比',
  benefit: '利益点',
  urgency: '紧迫感',
  cta: '行动号召',
  branding: '品牌',
  outro: '结尾',
};

export default function StructurePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { structure, setStructure, loading, setLoading, error, setError } = useProjectStore();
  const [selectedSegment, setSelectedSegment] = useState<StructureSegment | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (id) loadStructure(id);
  }, [id]);

  async function loadStructure(projectId: string) {
    setLoading(true);
    try {
      const res = await getStructure(projectId);
      setStructure(res.data || null);
    } catch (err: any) {
      setError(err.error || '加载结构失败');
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    if (!id || !structure) return;
    try {
      await updateStructure(id, structure);
      setEditing(false);
    } catch (err: any) {
      setError(err.error || '保存失败');
    }
  }

  if (loading && !structure) {
    return <div className="text-center py-12 text-slate-400">加载中...</div>;
  }

  if (!structure) {
    return (
      <div className="text-center py-12">
        <p className="text-slate-400 mb-4">还没有分析结果</p>
        <button onClick={() => navigate(`/project/${id}/analyze`)} className="text-primary-400 hover:text-primary-300">
          去分析 &rarr;
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(`/project/${id}/analyze`)} className="text-slate-400 hover:text-white transition">
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-xl font-bold text-white">视频结构分析</h1>
        </div>
        <div className="flex gap-2">
          {editing ? (
            <>
              <button onClick={handleSave} className="flex items-center gap-1 px-3 py-1.5 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm transition">
                <Save size={14} /> 保存
              </button>
              <button onClick={() => setEditing(false)} className="flex items-center gap-1 px-3 py-1.5 bg-slate-600 hover:bg-slate-500 text-white rounded-lg text-sm transition">
                <X size={14} /> 取消
              </button>
            </>
          ) : (
            <button onClick={() => setEditing(true)} className="flex items-center gap-1 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-sm transition">
              <Edit3 size={14} /> 编辑
            </button>
          )}
          <button
            onClick={() => navigate(`/project/${id}/editor`)}
            className="flex items-center gap-1 px-3 py-1.5 bg-primary-600 hover:bg-primary-500 text-white rounded-lg text-sm transition"
          >
            使用此结构 <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {/* Structure timeline bar */}
      <div className="bg-slate-800 border border-slate-700 rounded-lg p-6 mb-6">
        <h2 className="text-sm font-medium text-slate-400 mb-3">结构时间线</h2>
        <div className="flex rounded-lg overflow-hidden h-12">
          {structure.segments.map(seg => (
            <div
              key={seg.id}
              onClick={() => setSelectedSegment(selectedSegment?.id === seg.id ? null : seg)}
              className="flex items-center justify-center text-xs text-white font-medium cursor-pointer hover:opacity-80 transition relative group"
              style={{
                width: `${(seg.duration / structure.totalDuration) * 100}%`,
                backgroundColor: SEGMENT_COLORS[seg.type] || '#64748b',
                minWidth: '30px',
              }}
            >
              <span className="truncate px-1">{SEGMENT_LABELS[seg.type]}</span>
              <div className="absolute bottom-full mb-1 hidden group-hover:block bg-slate-900 text-slate-300 text-xs px-2 py-1 rounded whitespace-nowrap z-10">
                {secondsToTimecode(seg.startTime)} - {secondsToTimecode(seg.endTime)} ({seg.duration.toFixed(1)}s)
              </div>
            </div>
          ))}
        </div>
        <div className="flex justify-between mt-2 text-xs text-slate-500">
          <span>0:00</span>
          <span>{secondsToTimecode(structure.totalDuration)}</span>
        </div>
      </div>

      {/* Info grid */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-slate-800 border border-slate-700 rounded-lg p-4">
          <h3 className="text-sm font-medium text-slate-400 mb-2">音频特征</h3>
          <div className="space-y-1 text-sm text-slate-300">
            <div>BPM: {structure.audioProfile.bpm || '未检测'}</div>
            <div>人声: {structure.audioProfile.hasVoiceover ? '有' : '无'}</div>
            <div>背景音乐: {structure.audioProfile.hasMusic ? '有' : '无'}</div>
          </div>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-lg p-4">
          <h3 className="text-sm font-medium text-slate-400 mb-2">节奏特征</h3>
          <div className="space-y-1 text-sm text-slate-300">
            <div>整体节奏: {structure.pacing.overall === 'fast' ? '快' : structure.pacing.overall === 'slow' ? '慢' : '中等'}</div>
            <div>平均镜头间隔: {structure.pacing.avgCutInterval.toFixed(1)}s</div>
            <div>节奏模式: {structure.pacing.rhythmPattern}</div>
          </div>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-lg p-4">
          <h3 className="text-sm font-medium text-slate-400 mb-2">包装风格</h3>
          <div className="space-y-1 text-sm text-slate-300">
            <div>比例: {structure.packaging.aspectRatio}</div>
            <div>边框: {structure.packaging.hasBorder ? '有' : '无'}</div>
            <div>字幕位置: {structure.subtitleStyle.position}</div>
          </div>
        </div>
      </div>

      {/* Segment detail */}
      {selectedSegment && (
        <div className="bg-slate-800 border border-slate-700 rounded-lg p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: SEGMENT_COLORS[selectedSegment.type] }} />
              {SEGMENT_LABELS[selectedSegment.type]}
            </h2>
            <span className="text-sm text-slate-400">
              {secondsToTimecode(selectedSegment.startTime)} - {secondsToTimecode(selectedSegment.endTime)} ({selectedSegment.duration.toFixed(1)}s)
            </span>
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-slate-400">功能角色:</span>
              <span className="ml-2 text-slate-200">{selectedSegment.role}</span>
            </div>
            <div>
              <span className="text-slate-400">语调:</span>
              <span className="ml-2 text-slate-200">{selectedSegment.tone}</span>
            </div>
            <div>
              <span className="text-slate-400">镜头数:</span>
              <span className="ml-2 text-slate-200">{selectedSegment.cutCount}</span>
            </div>
            <div>
              <span className="text-slate-400">音乐强度:</span>
              <span className="ml-2 text-slate-200">{Math.round(selectedSegment.musicIntensity * 100)}%</span>
            </div>
          </div>
          {selectedSegment.transcript && (
            <div className="mt-3">
              <span className="text-slate-400 text-sm">字幕文案:</span>
              <p className="mt-1 text-slate-200 bg-slate-900 rounded p-3">{selectedSegment.transcript}</p>
            </div>
          )}
          {selectedSegment.visualDescription && (
            <div className="mt-3">
              <span className="text-slate-400 text-sm">画面描述:</span>
              <p className="mt-1 text-slate-200 bg-slate-900 rounded p-3">{selectedSegment.visualDescription}</p>
            </div>
          )}
          {selectedSegment.sellingPoints.length > 0 && (
            <div className="mt-3">
              <span className="text-slate-400 text-sm">卖点:</span>
              <div className="mt-1 space-y-1">
                {selectedSegment.sellingPoints.map((sp, i) => (
                  <div key={i} className="flex items-center gap-2 text-slate-200 bg-slate-900 rounded p-2">
                    <span className={`text-xs px-1.5 py-0.5 rounded ${
                      sp.emphasis === 'strong' ? 'bg-red-600' : sp.emphasis === 'moderate' ? 'bg-yellow-600' : 'bg-slate-600'
                    }`}>{sp.emphasis}</span>
                    {sp.text}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* All segments list */}
      <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
        <h2 className="text-sm font-medium text-slate-400 mb-3">所有片段 ({structure.segments.length})</h2>
        <div className="space-y-2">
          {structure.segments.map((seg, i) => (
            <div
              key={seg.id}
              onClick={() => setSelectedSegment(seg)}
              className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition ${
                selectedSegment?.id === seg.id ? 'bg-slate-700 border border-primary-500' : 'bg-slate-900 hover:bg-slate-700'
              }`}
            >
              <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: SEGMENT_COLORS[seg.type] }} />
              <span className="text-white font-medium w-8">{i + 1}</span>
              <span className="text-slate-300 w-20">{SEGMENT_LABELS[seg.type]}</span>
              <span className="text-slate-400 flex-1 truncate">{seg.role}</span>
              <span className="text-slate-500 text-sm">{secondsToTimecode(seg.startTime)}</span>
              <span className="text-slate-500 text-sm">{seg.duration.toFixed(1)}s</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
