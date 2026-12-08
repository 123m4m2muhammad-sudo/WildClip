/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { CreateClipsView } from './components/CreateClipsView.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { GlassNavbar, type NavRoute } from './components/GlassNavbar.tsx';
import { HelpCenterView } from './components/HelpCenterView.tsx';
import { MyProjectsView } from './components/MyProjectsView.tsx';
import { ProjectStudioView } from './components/ProjectStudioView.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { TemplatesView } from './components/TemplatesView.tsx';
import { WelcomeExperience } from './components/WelcomeExperience.tsx';
import { AuthProvider, useAuth } from './contexts/AuthContext.tsx';
import {
  deleteProjectFromCloud,
  listUserProjectsFromCloud,
  loadProjectClipsFromCloud,
  saveClipToCloud,
  saveNewProjectToCloud,
  updateClipInCloud,
} from './lib/cloudStore.ts';
import type {
  CaptionPresetId,
  ClipData,
  PipelineStageEvent,
  ProjectData,
} from './types/aiclip.ts';

function WildClipWorkspace() {
  const { authReady, user, profile, updatePreferences } = useAuth();
  const [activeRoute, setActiveRoute] = useState<NavRoute>('welcome');

  const [projects, setProjects] = useState<ProjectData[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);

  const [activeProject, setActiveProject] = useState<ProjectData | null>(null);
  const [activeClips, setActiveClips] = useState<ClipData[]>([]);
  const [loadingClips, setLoadingClips] = useState(false);
  const [sessionClipsByProject, setSessionClipsByProject] = useState<
    Record<string, ClipData[]>
  >({});

  const [activeJobProgress, setActiveJobProgress] = useState<{
    projectTitle: string;
    event: PipelineStageEvent;
  } | null>(null);

  const [selectedTemplate, setSelectedTemplate] = useState<CaptionPresetId>('bold-pop');

  useEffect(() => {
    if (profile?.defaultCaptionPreset) {
      setSelectedTemplate(profile.defaultCaptionPreset);
    }
  }, [profile?.defaultCaptionPreset]);

  useEffect(() => {
    if (!authReady || !user) return;

    let cancelled = false;
    setLoadingProjects(true);
    listUserProjectsFromCloud(user.uid)
      .then((cloudProjects) => {
        if (!cancelled) {
          setProjects(cloudProjects);
        }
      })
      .catch((err) => {
        console.error('Error loading projects:', err);
      })
      .finally(() => {
        if (!cancelled) setLoadingProjects(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, user?.uid]);

  const handleNavigate = useCallback((route: NavRoute) => {
    setActiveRoute(route);
    if (route !== 'projects') {
      setActiveProject(null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenProject = useCallback(
    async (project: ProjectData) => {
      setActiveRoute('projects');
      setActiveProject(project);

      const cached = sessionClipsByProject[project.id];
      if (cached && cached.length > 0) {
        setActiveClips(cached);
        return;
      }

      if (user) {
        setLoadingClips(true);
        try {
          const loaded = await loadProjectClipsFromCloud(user.uid, project.id);
          setActiveClips(loaded);
          setSessionClipsByProject((prev) => ({ ...prev, [project.id]: loaded }));
        } catch (err) {
          console.error('Failed loading project clips:', err);
          setActiveClips([]);
        } finally {
          setLoadingClips(false);
        }
      } else {
        setActiveClips(project.clips ?? []);
      }
    },
    [sessionClipsByProject, user]
  );

  const handleProjectCreated = useCallback(
    async (project: ProjectData, clips: ClipData[]) => {
      setProjects((prev) => [project, ...prev.filter((p) => p.id !== project.id)]);
      setSessionClipsByProject((prev) => ({ ...prev, [project.id]: clips }));
      setActiveProject(project);
      setActiveClips(clips);
      setActiveRoute('projects');

      if (user) {
        try {
          await saveNewProjectToCloud(user.uid, project);
          await Promise.all(
            clips.map((clip) => saveClipToCloud(user.uid, project.id, clip))
          );
        } catch (err) {
          console.error('Cloud sync after creation failed:', err);
        }
      }
    },
    [user]
  );

  const handleUpdateClip = useCallback(
    async (updatedClip: ClipData) => {
      setActiveClips((prev) =>
        prev.map((c) => (c.id === updatedClip.id ? updatedClip : c))
      );
      setSessionClipsByProject((prev) => ({
        ...prev,
        [updatedClip.projectId]: (prev[updatedClip.projectId] ?? []).map((c) =>
          c.id === updatedClip.id ? updatedClip : c
        ),
      }));

      if (user) {
        await updateClipInCloud(updatedClip.projectId, updatedClip.id, {
          startSec: updatedClip.startSec,
          endSec: updatedClip.endSec,
          framingMode: updatedClip.framingMode,
          captionPreset: updatedClip.captionPreset,
          renderStatus: updatedClip.renderStatus,
          downloadUrl: updatedClip.downloadUrl,
        });
      }
    },
    [user]
  );

  const handleDeleteProject = useCallback(
    async (projectId: string) => {
      const target = projects.find((p) => p.id === projectId);
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      if (activeProject?.id === projectId) {
        setActiveProject(null);
        setActiveClips([]);
      }
      if (target?.serverJobId) {
        void fetch(`/api/jobs/${target.serverJobId}`, { method: 'DELETE' });
      }
      if (user) {
        try {
          await deleteProjectFromCloud(user.uid, projectId);
        } catch (err) {
          console.error('Failed deleting cloud project:', err);
        }
      }
    },
    [projects, activeProject?.id, user]
  );

  const handleSelectTemplate = useCallback(
    (presetId: CaptionPresetId) => {
      setSelectedTemplate(presetId);
      if (user) {
        void updatePreferences({ defaultCaptionPreset: presetId });
      }
      setActiveRoute('create');
    },
    [user, updatePreferences]
  );

  const viewKey =
    activeRoute === 'projects' && activeProject
      ? `studio-${activeProject.id}`
      : activeRoute;

  return (
    <div className="relative min-h-screen wild-backdrop text-[#FFFFFF] flex flex-col overflow-x-hidden">
      {/* Lush Wild Orange & Forest Green Atmospheric Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      >
        <div className="absolute -top-44 left-[8%] w-[640px] h-[440px] rounded-full bg-[#FF6B1A]/[0.2] blur-[150px]" />
        <div className="absolute top-[12%] right-[4%] w-[560px] h-[420px] rounded-full bg-[#22C55E]/[0.18] blur-[150px]" />
        <div className="absolute bottom-[-160px] left-[22%] w-[520px] h-[380px] rounded-full bg-[#B9F500]/[0.11] blur-[150px]" />
        <div className="absolute bottom-[-120px] right-[10%] w-[460px] h-[340px] rounded-full bg-[#FF8533]/[0.16] blur-[140px]" />
      </div>

      <GlassNavbar activeRoute={activeRoute} onNavigate={handleNavigate} />

      <main className="relative z-10 flex-1 w-full max-w-[1440px] mx-auto px-5 sm:px-10 pt-6 sm:pt-10 perspective-stage">
        <AnimatePresence mode="wait">
          <motion.div
            key={viewKey}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeRoute === 'welcome' && (
              <WelcomeExperience
                projectCount={projects.length}
                onStartCreating={() => handleNavigate('create')}
                onExploreWorkspace={() => handleNavigate('dashboard')}
                onOpenTemplates={() => handleNavigate('templates')}
              />
            )}

            {activeRoute === 'dashboard' && (
              <DashboardView
                projects={projects}
                loadingProjects={loadingProjects}
                activeJobProgress={activeJobProgress}
                onStartNewProject={() => handleNavigate('create')}
                onOpenProject={(p) => void handleOpenProject(p)}
                onDeleteProject={(id) => void handleDeleteProject(id)}
                onViewAllProjects={() => handleNavigate('projects')}
              />
            )}

            {activeRoute === 'create' && (
              <CreateClipsView
                initialPreset={selectedTemplate}
                initialFraming={profile?.defaultFramingMode ?? 'crop'}
                initialDuration={profile?.defaultTargetDuration ?? 30}
                onJobProgressChange={setActiveJobProgress}
                onProjectCreated={(proj, clips) =>
                  void handleProjectCreated(proj, clips)
                }
              />
            )}

            {activeRoute === 'projects' && activeProject && (
              <ProjectStudioView
                project={activeProject}
                clips={activeClips}
                loadingClips={loadingClips}
                onBack={() => setActiveProject(null)}
                onUpdateClip={handleUpdateClip}
              />
            )}

            {activeRoute === 'projects' && !activeProject && (
              <MyProjectsView
                projects={projects}
                loading={loadingProjects}
                onOpenProject={(p) => void handleOpenProject(p)}
                onDeleteProject={(id) => void handleDeleteProject(id)}
                onCreateNew={() => handleNavigate('create')}
              />
            )}

            {activeRoute === 'templates' && (
              <TemplatesView
                activePreset={selectedTemplate}
                onSelectTemplate={handleSelectTemplate}
              />
            )}

            {activeRoute === 'settings' && <SettingsView />}

            {activeRoute === 'help' && (
              <HelpCenterView onStartCreating={() => handleNavigate('create')} />
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <WildClipWorkspace />
      </AuthProvider>
    </ErrorBoundary>
  );
}
