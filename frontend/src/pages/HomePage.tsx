import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2, Play, FolderOpen } from 'lucide-react';
import { listProjects, createProject, deleteProject } from '../api/project';
import { useProjectStore } from '../stores/projectStore';
import type { Project } from '@video-engine/shared';

export default function HomePage() {
  const navigate = useNavigate();
  const { projects, setProjects, loading, setLoading, error, setError } = useProjectStore();
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');

  useEffect(() => {
    loadProjects();
  }, []);

  async function loadProjects() {
    setLoading(true);
    try {
      const res = await listProjects();
      setProjects(res.data || []);
    } catch (err: any) {
      setError(err.error || '加载项目失败');
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate() {
    if (!newName.trim()) return;
    try {
      const res = await createProject(newName, newDesc);
      if (res.success && res.data) {
        navigate(`/project/${res.data.id}/analyze`);
      }
    } catch (err: any) {
      setError(err.error || '创建项目失败');
    }
  }

  async function handleDelete(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm('确定删除此项目？')) return;
    try {
      await deleteProject(id);
      setProjects(projects.filter(p => p.id !== id));
    } catch (err: any) {
      setError(err.error || '删除项目失败');
    }
  }

  function getStatusLabel(status: Project['status']) {
    const map: Record<string, string> = {
      created: '已创建',
      uploading: '上传中',
      uploaded: '已上传',
      analyzing: '分析中',
      analyzed: '已分析',
      editing: '编辑中',
      composing: '合成中',
      completed: '已完成',
      error: '出错',
    };
    return map[status] || status;
  }

  function getStatusColor(status: Project['status']) {
    const map: Record<string, string> = {
      created: 'bg-slate-600',
      uploaded: 'bg-blue-600',
      analyzing: 'bg-yellow-600',
      analyzed: 'bg-green-600',
      editing: 'bg-purple-600',
      composing: 'bg-orange-600',
      completed: 'bg-emerald-600',
      error: 'bg-red-600',
    };
    return map[status] || 'bg-slate-600';
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white">我的项目</h1>
          <p className="text-slate-400 mt-1">上传样例视频，分析结构，迁移创作</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-500 text-white rounded-lg transition"
        >
          <Plus size={18} />
          新建项目
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-900/50 border border-red-700 rounded-lg text-red-300">
          {error}
        </div>
      )}

      {showCreate && (
        <div className="mb-6 p-4 bg-slate-800 border border-slate-700 rounded-lg">
          <h3 className="text-lg font-semibold text-white mb-3">新建项目</h3>
          <input
            type="text"
            placeholder="项目名称"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            className="w-full mb-3 px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-primary-500"
            autoFocus
          />
          <input
            type="text"
            placeholder="描述（可选）"
            value={newDesc}
            onChange={e => setNewDesc(e.target.value)}
            className="w-full mb-3 px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-primary-500"
          />
          <div className="flex gap-2">
            <button onClick={handleCreate} className="px-4 py-2 bg-primary-600 hover:bg-primary-500 text-white rounded-lg transition">
              创建
            </button>
            <button onClick={() => setShowCreate(false)} className="px-4 py-2 bg-slate-600 hover:bg-slate-500 text-white rounded-lg transition">
              取消
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-slate-400">加载中...</div>
      ) : projects.length === 0 ? (
        <div className="text-center py-16">
          <FolderOpen size={48} className="mx-auto text-slate-600 mb-4" />
          <p className="text-slate-400 text-lg">还没有项目</p>
          <p className="text-slate-500 mt-1">点击"新建项目"开始创建你的第一个爆款视频</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map(project => (
            <div
              key={project.id}
              onClick={() => navigate(`/project/${project.id}/analyze`)}
              className="bg-slate-800 border border-slate-700 rounded-lg p-4 cursor-pointer hover:border-primary-500 transition group"
            >
              <div className="flex items-start justify-between mb-3">
                <h3 className="font-semibold text-white group-hover:text-primary-400 transition truncate flex-1">
                  {project.name}
                </h3>
                <button
                  onClick={e => handleDelete(project.id, e)}
                  className="p-1 text-slate-500 hover:text-red-400 transition opacity-0 group-hover:opacity-100"
                >
                  <Trash2 size={16} />
                </button>
              </div>

              {project.sampleVideo?.thumbnailPath && (
                <div className="mb-3 rounded overflow-hidden bg-slate-900 aspect-video">
                  <img
                    src={`/data/projects/${project.id}/${project.sampleVideo.thumbnailPath}`}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {project.description && (
                <p className="text-sm text-slate-400 mb-2 truncate">{project.description}</p>
              )}

              <div className="flex items-center justify-between">
                <span className={`text-xs px-2 py-1 rounded ${getStatusColor(project.status)} text-white`}>
                  {getStatusLabel(project.status)}
                </span>
                <span className="text-xs text-slate-500">
                  {new Date(project.createdAt).toLocaleDateString('zh-CN')}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
