import type { Project } from "../data/projects";
export const media = import.meta.env.BASE_URL + "lumayn/";
export const demo = "https://lumayn-dental-demo.vercel.app/";
export const lumayn: Project = {
  id: "project-lumayn",
  slug: "lumayn",
  name: "LUMAYN",
  status: "published",
  index: "03",
  order: 4,
  category: "Healthcare",
  kind: "Bilingual Healthcare Experience & Brand Identity",
  atmosphere: "clinical",
  featured: true,
  tagline: "A calmer path to dental care.",
  description:
    "An independent concept for a Dubai dental clinic, from the first question about care to a visit request in English or Arabic.",
  focus: ["Treatment discovery", "Patient confidence", "Bilingual appointment journeys"],
  contribution: ["Product strategy", "Brand identity", "UX & UI", "Motion", "Design engineering"],
  media: {
    cover: {
      id: "lumayn-home",
      type: "image",
      url: media + "home-en-hero.webp",
      alt: "LUMAYN homepage with two routes into care",
    },
  },
  caseStudy: {},
};
