import { ArrowUpRight, Film, FolderOpen, Search, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { formatBytes, formatDuration, formatRelativeDate } from '../lib/format.ts';
import type { ProjectData } from '../types/aiclip.ts';

interface MyProjectsViewProps {
  projects: ProjectData[];
  loading: boolean;
  onOpenProject: (project: ProjectData) => void;
  onDeleteProject: (projectId: string) => void;
  onCreateNew: () => void;
}

type StatusFilter = 'all' | 'completed' | 'processing' | 'failed';

export function MyProjectsView({
  projects,
  loading,
  onOpenProject,
  onDeleteProject,
  onCreateNew,
}: MyProjectsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (q && !p.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [projects, searchQuery, statusFilter]);

  return (
    <div className="space-y-10 pb-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pt-2">
        <div className="space-y-2.5 max-w-2xl">
          <p className="font-mono-tabular text-xs text-[#B9F500] tracking-wider">
            WILDCLIP ARCHIVE
          </p>
          <h1 className="font-clash text-4xl sm:text-5xl lg:text-6xl font-bold tracking-[-0.035em] leading-[0.98] text-white">
            Saved projects.
          </h1>
          <p className="text-sm sm:text-base text-[#B4C2B6]">
            Revisit transcripts, refine highlight boundaries, and export vertical 9:16 MP4s.
          </p>
        </div>

        <motion.button
          type="button"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.98 }}
          onClick={onCreateNew}
          className="inline-flex items-center gap-2 px-5 py-3 text-xs sm:text-sm font-semibold text-white bg-[#FF6B1A] hover:bg-[#FF8533] rounded-xl transition-colors cursor-pointer whitespace-nowrap self-start md:self-auto shadow-[0_12px_32px_-10px_rgba(255,107,26,0.85)]"
        >
          <span>New Project</span>
          <ArrowUpRight className="w-4 h-4 text-[#B9F500]" />
        </motion.button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#B4C2B6] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search projects by title..."
            className="w-full pl-10 pr-4 py-2.5 text-sm text-white liquid-glass-subtle focus:border-[#FF8533] rounded-xl focus:outline-none"
          />
        </div>

        <div className="inline-flex items-center gap-1 p-1 liquid-glass-subtle rounded-xl self-start">
          {(['all', 'completed', 'processing', 'failed'] as StatusFilter[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg capitalize transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === tab
                  ? 'bg-[#FF6B1A] text-white'
                  : 'text-[#B4C2B6] hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Projects Liquid Glass List */}
      <div className="liquid-glass rounded-2xl overflow-hidden">
        {loading ? (
          <div className="divide-y divide-white/[0.06]">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="p-5 flex items-center justify-between gap-4 opacity-60">
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-56 bg-white/[0.06] rounded" />
                  <div className="h-3 w-36 bg-white/[0.05] rounded" />
                </div>
                <div className="h-4 w-16 bg-white/[0.06] rounded" />
              </div>
            ))}
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="p-14 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl liquid-glass-subtle flex items-center justify-center mx-auto">
              <FolderOpen className="w-5 h-5 text-[#B4C2B6]" />
            </div>
            <div className="space-y-1.5">
              <p className="font-display text-base font-semibold text-white">
                {projects.length === 0
                  ? 'No saved projects yet'
                  : 'No projects match your filter'}
              </p>
              <p className="text-xs sm:text-sm text-[#B4C2B6] max-w-md mx-auto">
                {projects.length === 0
                  ? 'Upload a video to generate your first batch of 9:16 vertical shorts.'
                  : 'Try clearing your search term or switching status tabs.'}
              </p>
            </div>
            {projects.length === 0 && (
              <button
                type="button"
                onClick={onCreateNew}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#FF6B1A] hover:bg-[#FF8533] rounded-xl transition-colors cursor-pointer"
              >
                <span>Create Clips</span>
                <ArrowUpRight className="w-4 h-4 text-[#B9F500]" />
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {filteredProjects.map((project) => (
              <div
                key={project.id}
                className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-white/[0.03] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onOpenProject(project)}
                  className="flex items-center gap-4 min-w-0 flex-1 text-left cursor-pointer group"
                >
                  <div className="w-11 h-11 rounded-xl liquid-glass-subtle flex items-center justify-center shrink-0 group-hover:border-[#FF8533]/60 transition-colors">
                    <Film className="w-4 h-4 text-[#B9F500]" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="font-display text-sm sm:text-base font-semibold text-white truncate">
                      {project.title}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-[#B4C2B6] font-mono-tabular flex-wrap">
                      <span>{formatDuration(project.durationSec)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {project.clipCount} {project.clipCount === 1 ? 'short' : 'shorts'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {project.width > 0 ? `${project.width}×${project.height}` : '9:16'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatBytes(project.fileSizeBytes)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-sans">{formatRelativeDate(project.updatedAtMs)}</span>
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-4 shrink-0">
                  <span
                    className={`font-mono-tabular text-[11px] font-semibold tracking-wider whitespace-nowrap ${
                      project.status === 'completed'
                        ? 'text-[#B9F500]'
                        : project.status === 'failed'
                          ? 'text-rose-400'
                          : 'text-[#FF8533]'
                    }`}
                  >
                    {project.status === 'completed'
                      ? 'READY'
                      : project.status === 'failed'
                        ? 'FAILED'
                        : 'PROCESSING'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteProject(project.id)}
                    aria-label={`Delete ${project.title}`}
                    className="p-2 text-[#B4C2B6] hover:text-rose-400 rounded-lg hover:bg-white/[0.05] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
