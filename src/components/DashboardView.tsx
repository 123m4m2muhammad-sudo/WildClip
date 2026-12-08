import { ArrowUpRight, Film, Loader2, Trash2, UploadCloud } from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { formatBytes, formatDuration, formatRelativeDate } from '../lib/format.ts';
import type { PipelineStageEvent, ProjectData } from '../types/aiclip.ts';

interface DashboardViewProps {
  projects: ProjectData[];
  loadingProjects: boolean;
  activeJobProgress: { projectTitle: string; event: PipelineStageEvent } | null;
  onStartNewProject: () => void;
  onOpenProject: (project: ProjectData) => void;
  onDeleteProject: (projectId: string) => void;
  onViewAllProjects: () => void;
}

export function DashboardView({
  projects,
  loadingProjects,
  activeJobProgress,
  onStartNewProject,
  onOpenProject,
  onDeleteProject,
  onViewAllProjects,
}: DashboardViewProps) {
  const { user, profile } = useAuth();
  const totalClips = projects.reduce((sum, p) => sum + (p.clipCount || 0), 0);
  const completedCount = projects.filter((p) => p.status === 'completed').length;

  return (
    <div className="space-y-12 pb-10">
      {/* Editorial Studio Header */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pt-2">
        <div className="space-y-3 max-w-2xl">
          <p className="font-mono-tabular text-xs text-[#B9F500] tracking-wider">
            {user
              ? `STUDIO WORKSPACE · ${(profile?.displayName || 'CREATOR').toUpperCase()}`
              : 'STUDIO WORKSPACE'}
          </p>
          <h1 className="font-clash text-4xl sm:text-5xl lg:text-6xl font-bold tracking-[-0.035em] leading-[0.98] text-white">
            Your creative command center.
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <motion.button
            type="button"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.98 }}
            onClick={onStartNewProject}
            className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-[#723BFA] hover:bg-[#8B5CF6] rounded-xl transition-colors cursor-pointer whitespace-nowrap shadow-[0_12px_32px_-10px_rgba(114,59,250,0.85)]"
          >
            <UploadCloud className="w-4 h-4" />
            <span>Create Project</span>
            <ArrowUpRight className="w-4 h-4 text-[#B9F500]" />
          </motion.button>
        </div>
      </section>

      {/* Restrained Horizontal Studio Counters (Zero Boxy Cards) */}
      <section className="border-y border-white/[0.08] py-6 grid grid-cols-2 sm:grid-cols-3 gap-8">
        <div className="space-y-1">
          <span className="text-xs text-[#A5A5AA]">Projects</span>
          <p className="font-clash text-3xl sm:text-4xl font-bold text-white font-mono-tabular">
            {String(projects.length).padStart(2, '0')}
          </p>
        </div>
        <div className="space-y-1">
          <span className="text-xs text-[#A5A5AA]">Vertical Shorts</span>
          <p className="font-clash text-3xl sm:text-4xl font-bold text-[#B9F500] font-mono-tabular">
            {String(totalClips).padStart(2, '0')}
          </p>
        </div>
        <div className="space-y-1 col-span-2 sm:col-span-1">
          <span className="text-xs text-[#A5A5AA]">Ready for Export</span>
          <p className="font-clash text-3xl sm:text-4xl font-bold text-white font-mono-tabular">
            {String(completedCount).padStart(2, '0')}
          </p>
        </div>
      </section>

      {/* Active Server Processing Monitor */}
      {activeJobProgress && (
        <div className="liquid-glass rounded-2xl p-6 space-y-3 border-[#723BFA]/50">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <Loader2 className="w-4 h-4 text-[#B9F500] animate-spin shrink-0" />
              <div className="min-w-0">
                <p className="font-display text-sm font-semibold text-white truncate">
                  {activeJobProgress.projectTitle}
                </p>
                <p className="text-xs text-[#A5A5AA] truncate">
                  {activeJobProgress.event.message}
                </p>
              </div>
            </div>
            <span className="font-mono-tabular text-sm font-semibold text-[#B9F500] shrink-0">
              {activeJobProgress.event.percent}%
            </span>
          </div>
          <div className="h-1.5 w-full bg-white/[0.06] rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#723BFA] via-[#8B5CF6] to-[#B9F500] transition-all duration-300"
              style={{ width: `${activeJobProgress.event.percent}%` }}
            />
          </div>
        </div>
      )}

      {/* Recent Projects Visual Showcase */}
      <section className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-white">
            Recent Projects
          </h2>
          {projects.length > 0 && (
            <button
              type="button"
              onClick={onViewAllProjects}
              className="text-xs font-medium text-[#A5A5AA] hover:text-white transition-colors cursor-pointer"
            >
              All projects →
            </button>
          )}
        </div>

        {loadingProjects ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-56 liquid-glass-subtle rounded-2xl opacity-60"
              />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="liquid-glass rounded-2xl p-12 text-center space-y-4">
            <p className="font-clash text-2xl font-bold text-white">
              Nothing in your studio yet.
            </p>
            <p className="text-sm text-[#A5A5AA] max-w-md mx-auto">
              Drop a long-form recording to generate your first batch of vertical 9:16 shorts with dynamic captions.
            </p>
            <button
              type="button"
              onClick={onStartNewProject}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#723BFA] hover:bg-[#8B5CF6] rounded-xl transition-colors cursor-pointer"
            >
              <span>Bring a video to life</span>
              <ArrowUpRight className="w-4 h-4 text-[#B9F500]" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.slice(0, 6).map((project) => (
              <div
                key={project.id}
                className="group liquid-glass rounded-2xl overflow-hidden flex flex-col justify-between transition-all duration-200 hover:border-white/30"
              >
                <button
                  type="button"
                  onClick={() => onOpenProject(project)}
                  className="text-left flex-1 flex flex-col cursor-pointer"
                >
                  {/* Visual Thumbnail Strip */}
                  <div className="relative h-36 w-full bg-[#131317] overflow-hidden border-b border-white/[0.08]">
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-br from-[#723BFA]/25 via-transparent to-[#B9F500]/10 group-hover:opacity-90 transition-opacity"
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-12 h-20 rounded-lg border border-white/20 bg-white/[0.04] flex items-center justify-center group-hover:scale-105 transition-transform duration-200">
                        <Film className="w-5 h-5 text-[#B9F500]" />
                      </div>
                    </div>
                    <div className="absolute bottom-3 inset-x-4 flex items-center justify-between text-[11px] font-mono-tabular">
                      <span className="text-[#A5A5AA]">
                        {project.width > 0 ? `${project.width}×${project.height}` : '9:16'}
                      </span>
                      <span
                        className={
                          project.status === 'completed'
                            ? 'text-[#B9F500]'
                            : project.status === 'failed'
                              ? 'text-rose-400'
                              : 'text-[#8B5CF6]'
                        }
                      >
                        {project.status === 'completed'
                          ? 'READY'
                          : project.status === 'failed'
                            ? 'FAILED'
                            : 'PROCESSING'}
                      </span>
                    </div>
                  </div>

                  <div className="p-5 space-y-2 flex-1">
                    <h3 className="font-display text-base font-semibold text-white truncate">
                      {project.title}
                    </h3>
                    <div className="flex items-center gap-2 text-xs text-[#A5A5AA] font-mono-tabular flex-wrap">
                      <span>{formatDuration(project.durationSec)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {project.clipCount} {project.clipCount === 1 ? 'clip' : 'clips'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatBytes(project.fileSizeBytes)}</span>
                    </div>
                  </div>
                </button>

                <div className="px-5 py-3 border-t border-white/[0.06] flex items-center justify-between text-xs text-[#A5A5AA]">
                  <span>{formatRelativeDate(project.updatedAtMs)}</span>
                  <button
                    type="button"
                    onClick={() => onDeleteProject(project.id)}
                    aria-label={`Delete ${project.title}`}
                    className="p-1.5 text-[#A5A5AA] hover:text-rose-400 rounded-md hover:bg-white/[0.05] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
