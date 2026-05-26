import { create } from 'zustand';
import type { Project, StructuralPattern, Timeline } from '@video-engine/shared';

interface ProjectStore {
  projects: Project[];
  currentProject: Project | null;
  structure: StructuralPattern | null;
  timeline: Timeline | null;
  loading: boolean;
  error: string | null;

  setProjects: (projects: Project[]) => void;
  setCurrentProject: (project: Project | null) => void;
  setStructure: (structure: StructuralPattern | null) => void;
  setTimeline: (timeline: Timeline | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  updateProjectStatus: (status: Project['status']) => void;
}

export const useProjectStore = create<ProjectStore>((set) => ({
  projects: [],
  currentProject: null,
  structure: null,
  timeline: null,
  loading: false,
  error: null,

  setProjects: (projects) => set({ projects }),
  setCurrentProject: (project) => set({ currentProject: project }),
  setStructure: (structure) => set({ structure }),
  setTimeline: (timeline) => set({ timeline }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),
  updateProjectStatus: (status) =>
    set((state) => ({
      currentProject: state.currentProject
        ? { ...state.currentProject, status }
        : null,
    })),
}));
