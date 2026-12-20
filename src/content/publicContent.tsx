import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { localContentRepository, type ContentRepository } from "./repository";
import { supabaseContentRepository } from "./supabaseRepository";

const PublicContentContext = createContext<ContentRepository>(localContentRepository);
const PublicLoadingContext = createContext(false);
const publicContentWithoutProjects: ContentRepository = {
  ...localContentRepository,
  getProjects: () => [],
  getFeaturedProjects: () => [],
  getProjectBySlug: () => undefined,
};

/**
 * Once configured, public routes wait for remote reads before rendering. The
 * project's published set is authoritative, including an empty result after
 * unpublishing. Other sections retain approved local fallbacks.
 */
export function PublicContentProvider({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<ContentRepository>(localContentRepository);
  const useRemote =
    import.meta.env.VITE_CONTENT_SOURCE === "supabase" && Boolean(supabaseContentRepository);
  const [loading, setLoading] = useState(useRemote);

  useEffect(() => {
    if (!useRemote || !supabaseContentRepository) return;
    let current = true;
    const timeout = window.setTimeout(() => {
      if (!current) return;
      console.error("Published portfolio content timed out.");
      setContent(publicContentWithoutProjects);
      setLoading(false);
    }, 15_000);
    void Promise.all([
      supabaseContentRepository.getSiteSettings(),
      supabaseContentRepository.getHomepageContent(),
      supabaseContentRepository.getExperience(),
      supabaseContentRepository.getExpertise(),
      supabaseContentRepository.getProjects(),
    ])
      .then(([profile, homepage, experience, expertise, projects]) => {
        if (!current) return;
        window.clearTimeout(timeout);
        if (projects.state === "error")
          console.error("Published projects could not be loaded", projects.message);
        setContent((fallback) => ({
          getSiteSettings: () =>
            profile.state === "ready" ? profile.data : fallback.getSiteSettings(),
          getHomepageContent: () =>
            homepage.state === "ready" ? homepage.data : fallback.getHomepageContent(),
          getExperience: () =>
            experience.state === "ready" ? [...experience.data] : fallback.getExperience(),
          getExpertise: () =>
            expertise.state === "ready" ? [...expertise.data] : fallback.getExpertise(),
          getProjects: () => (projects.state === "ready" ? projects.data : []),
          getFeaturedProjects: () => {
            const source = projects.state === "ready" ? projects.data : [];
            return source.filter((project) => project.featured);
          },
          getProjectBySlug: (slug) => {
            const source = projects.state === "ready" ? projects.data : [];
            return source.find((project) => project.slug === slug);
          },
        }));
        setLoading(false);
      })
      .catch((error) => {
        if (!current) return;
        window.clearTimeout(timeout);
        console.error("Published portfolio content could not be loaded", error);
        setContent(publicContentWithoutProjects);
        setLoading(false);
      });
    return () => {
      current = false;
      window.clearTimeout(timeout);
    };
  }, [useRemote]);

  const value = useMemo<ContentRepository>(() => ({
    ...content,
    getProjects: () => content.getProjects().filter((project) => project.slug !== "pharmacyos"),
    getFeaturedProjects: () => content.getFeaturedProjects().filter((project) => project.slug !== "pharmacyos"),
    getProjectBySlug: (slug) => slug === "pharmacyos" ? undefined : content.getProjectBySlug(slug),
  }), [content]);
  return (
    <PublicLoadingContext.Provider value={loading}>
      <PublicContentContext.Provider value={value}>{children}</PublicContentContext.Provider>
    </PublicLoadingContext.Provider>
  );
}

export function usePublicContent() {
  return useContext(PublicContentContext);
}

export function usePublicContentLoading() {
  return useContext(PublicLoadingContext);
}
