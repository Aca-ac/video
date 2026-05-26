import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Wand2, Save, Play, Plus, Trash2 } from 'lucide-react';
import { getTimeline, updateTimeline, generateTimeline, aiEdit } from '../api/ai';
import { getProject } from '../api/project';
import { useProjectStore } from '../stores/projectStore';
import { secondsToTimecode } from '@video-engine/shared';
import type { Timeline, Track, TimelineSegment, SegmentType } from '@video-engine/shared';

const SEGMENT_COLORS: Record<SegmentType, string> = {
  hook: '#ef4444', problem: '#f97316', transition: '#a855f7', 'product-show': '#22c55e',
  proof: '#06b6d4', explanation: '#3b82f6', comparison: '#eab308', benefit: '#14b8a6',
  urgency: '#f43f5e', cta: '#ec4899', branding: '#8b5cf6', outro: '#64748b',
};

export default function EditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { timeline, setTimeline, currentProject, setCurrentProject, setLoading, setError, error } = useProjectStore();
  const [showGenerate, setShowGenerate] = useState(false);
  const [topic, setTopic] = useState('');
  const [productInfo, setProductInfo] = useState('');
  const [aiInstruction, setAiInstruction] = useState('');
  const [showAiChat, setShowAiChat] = useState(false);
  const [aiResponse, setAiResponse] = useState('');

  useEffect(() => {
    if (id) {
      loadProject(id);
      loadTimeline(id);
    }
  }, [id]);

  async function loadProject(projectId: string) {
    try {
      const res = await getProject(projectId);
      setCurrentProject(res.data || null);
    } catch {}
  }

  async function loadTimeline(projectId: string) {
    setLoading(true);
    try {
      const res = await getTimeline(projectId);
      setTimeline(res.data || null);
    } catch {
      // No timeline yet
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerate() {
    if (!id) return;
    setLoading(true);
    try {
      const res = await generateTimeline(id, { topic, productInfo });
      setTimeline(res.data || null);
      setShowGenerate(false);
    } catch (err: any) {
      setError(err.error || '生成失败');
    } finally {
      setLoading(false);
    }
  }

  async function handleAiEdit() {
    if (!id || !aiInstruction.trim()) return;
    try {
      const res = await aiEdit(id, aiInstruction);
      setAiResponse(res.data?.changes?.join('\n') || '已处理');
      if (res.data?.timeline) setTimeline(res.data.timeline);
    } catch (err: any) {
      setError(err.error || 'AI编辑失败');
    }
  }

  async function handleSave() {
    if (!id || !timeline) return;
    try {
      await updateTimeline(id, timeline);
    } catch (err: any) {
      setError(err.error || '保存失败');
    }
  }

  function addSegmentToTrack(track: Track) {
    if (!timeline) return;
    const lastSeg = track.segments[track.segments.length - 1];
    const startTime = lastSeg ? lastSeg.endTime : 0;
    const newSeg: TimelineSegment = {
      id: crypto.randomUUID(),
      trackId: track.id,
      startTime,
      endTime: startTime + 3,
      sourceRef: '',
      sourceStartTime: 0,
      sourceEndTime: 3,
      transitionIn: null,
      transitionOut: null,
      structureRole: 'hook',
    };
    track.segments.push(newSeg);
    setTimeline({ ...timeline, tracks: [...timeline.tracks] });
  }

  function removeSegment(track: Track, segId: string) {
    if (!timeline) return;
    track.segments = track.segments.filter(s => s.id !== segId);
    setTimeline({ ...timeline, tracks: [...timeline.tracks] });
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(`/project/${id}/analyze`)} className="text-slate-400 hover:text-white">
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-xl font-bold text-white">时间线编辑器</h1>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowAiChat(!showAiChat)} className="flex items-center gap-1 px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-sm transition">
            <Wand2 size={14} /> AI 编辑
          </button>
          {timeline && (
            <button onClick={handleSave} className="flex items-center gap-1 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-sm transition">
              <Save size={14} /> 保存
            </button>
          )}
          <button
            onClick={() => navigate(`/project/${id}/compose`)}
            className="flex items-center gap-1 px-3 py-1.5 bg-primary-600 hover:bg-primary-500 text-white rounded-lg text-sm transition"
          >
            <Play size={14} /> 合成视频
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-900/50 border border-red-700 rounded-lg text-red-300">{error}</div>
      )}

      {/* AI Chat Panel */}
      {showAiChat && (
        <div className="bg-slate-800 border border-slate-700 rounded-lg p-4 mb-6">
          <h3 className="text-sm font-medium text-slate-400 mb-2">AI 自然语言编辑</h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={aiInstruction}
              onChange={e => setAiInstruction(e.target.value)}
              placeholder="例如: 把开头hook变得更紧张刺激，增加紧迫感..."
              className="flex-1 px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-primary-500"
              onKeyDown={e => e.key === 'Enter' && handleAiEdit()}
            />
            <button onClick={handleAiEdit} className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg transition">
              执行
            </button>
          </div>
          {aiResponse && (
            <div className="mt-3 p-3 bg-slate-900 rounded text-sm text-slate-300">{aiResponse}</div>
          )}
        </div>
      )}

      {/* No timeline - generate prompt */}
      {!timeline ? (
        <div className="bg-slate-800 border border-slate-700 rounded-lg p-8 text-center">
          <h2 className="text-lg font-semibold text-white mb-2">还没有时间线</h2>
          <p className="text-slate-400 mb-4">基于分析好的视频结构，AI 将为你生成新的视频方案</p>
          {showGenerate ? (
            <div className="max-w-md mx-auto text-left">
              <input
                type="text"
                placeholder="主题/标题"
                value={topic}
                onChange={e => setTopic(e.target.value)}
                className="w-full mb-3 px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-primary-500"
              />
              <textarea
                placeholder="产品信息 / 内容描述"
                value={productInfo}
                onChange={e => setProductInfo(e.target.value)}
                rows={3}
                className="w-full mb-3 px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-primary-500 resize-none"
              />
              <div className="flex gap-2">
                <button onClick={handleGenerate} className="px-4 py-2 bg-primary-600 hover:bg-primary-500 text-white rounded-lg transition">
                  生成时间线
                </button>
                <button onClick={() => setShowGenerate(false)} className="px-4 py-2 bg-slate-600 hover:bg-slate-500 text-white rounded-lg transition">
                  取消
                </button>
              </div>
            </div>
          ) : (
            <button onClick={() => setShowGenerate(true)} className="px-6 py-2 bg-primary-600 hover:bg-primary-500 text-white rounded-lg transition">
              开始生成
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Timeline info */}
          <div className="bg-slate-800 border border-slate-700 rounded-lg p-4 mb-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-white font-medium">{timeline.name}</h2>
                <p className="text-sm text-slate-400">
                  {secondsToTimecode(timeline.duration)} | {timeline.fps}fps | {timeline.resolution.width}x{timeline.resolution.height}
                </p>
              </div>
              <span className="text-xs px-2 py-1 bg-slate-700 rounded text-slate-300">v{timeline.version}</span>
            </div>
          </div>

          {/* Multi-track timeline */}
          <div className="bg-slate-800 border border-slate-700 rounded-lg overflow-hidden">
            {/* Time ruler */}
            <div className="flex border-b border-slate-700">
              <div className="w-24 px-3 py-2 text-xs text-slate-500 flex-shrink-0 border-r border-slate-700">时间</div>
              <div className="flex-1 relative h-8">
                {Array.from({ length: Math.ceil(timeline.duration / 2) + 1 }, (_, i) => (
                  <div key={i} className="absolute top-0 h-full flex items-center text-xs text-slate-500" style={{ left: `${(i * 2 / timeline.duration) * 100}%` }}>
                    <span className="ml-1">{secondsToTimecode(i * 2)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Track rows */}
            {timeline.tracks.map(track => (
              <div key={track.id} className="flex border-b border-slate-700 last:border-b-0">
                <div className="w-24 px-3 py-2 text-sm text-slate-300 flex-shrink-0 border-r border-slate-700 flex items-center justify-between">
                  <span>{track.name}</span>
                  <button onClick={() => addSegmentToTrack(track)} className="text-slate-500 hover:text-white">
                    <Plus size={14} />
                  </button>
                </div>
                <div className="flex-1 relative min-h-[48px] py-1">
                  {track.segments.map(seg => (
                    <div
                      key={seg.id}
                      className="absolute top-1 bottom-1 rounded flex items-center px-2 text-xs text-white cursor-pointer hover:brightness-110 transition group"
                      style={{
                        left: `${(seg.startTime / timeline.duration) * 100}%`,
                        width: `${((seg.endTime - seg.startTime) / timeline.duration) * 100}%`,
                        backgroundColor: SEGMENT_COLORS[seg.structureRole] || '#64748b',
                        minWidth: '20px',
                      }}
                    >
                      <span className="truncate flex-1">
                        {seg.subtitleText || seg.structureRole}
                      </span>
                      <button
                        onClick={(e) => { e.stopPropagation(); removeSegment(track, seg.id); }}
                        className="ml-1 opacity-0 group-hover:opacity-100 text-white/70 hover:text-white"
                      >
                        <Trash2 size={10} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Segment details */}
          <div className="mt-4 bg-slate-800 border border-slate-700 rounded-lg p-4">
            <h3 className="text-sm font-medium text-slate-400 mb-3">片段列表</h3>
            <div className="space-y-2">
              {timeline.tracks.flatMap(track =>
                track.segments.map(seg => (
                  <div key={seg.id} className="flex items-center gap-3 p-2 bg-slate-900 rounded text-sm">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: SEGMENT_COLORS[seg.structureRole] || '#64748b' }} />
                    <span className="text-slate-300 w-16">{track.name.replace('轨道', '')}</span>
                    <span className="text-slate-400">{secondsToTimecode(seg.startTime)} - {secondsToTimecode(seg.endTime)}</span>
                    <span className="text-slate-500 flex-1 truncate">{seg.subtitleText || seg.structureRole}</span>
                    {seg.transitionIn && <span className="text-xs px-1.5 py-0.5 bg-slate-700 rounded text-slate-400">{seg.transitionIn.type}</span>}
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
