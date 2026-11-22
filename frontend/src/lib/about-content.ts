export type AboutActivity = { title: string; description: string };
export type AboutProfile = { name: string; description: string; email: string; link: string };

export type AboutContent = {
  title: string;
  tagline: string;
  introduction: string;
  activitiesTitle: string;
  activitiesIntro: string;
  activities: AboutActivity[];
  visionTitle: string;
  vision: string;
  profilesTitle: string;
  profiles: AboutProfile[];
  contactTitle: string;
  contactEmail: string;
  closing: string;
};

export const starterAbout: AboutContent = {
  title: "About Geo-Kurdistan",
  tagline: "Exploring the Geology of Kurdistan, Connecting Science with the Field.",
  introduction: [
    "Geo-Kurdistan is an independent geological and scientific platform dedicated to documenting, exploring, understanding and promoting the geological heritage and natural resources of the Kurdistan Region of Iraq.",
    "Our mission is to make geological knowledge accessible to students, researchers, professionals and anyone interested in the Earth sciences, while creating a reliable platform that connects geological research, education, fieldwork and practical applications.",
    "The platform is managed by Mr. Arkan O. Sharazwri and Miss Baran I. Hussein, who share an interest in geology, scientific exploration and the development of geological knowledge and services in Kurdistan.",
  ].join("\n\n"),
  activitiesTitle: "What We Do",
  activitiesIntro: "Geo-Kurdistan brings together scientific information and practical geological services through several activities:",
  activities: [
    { title: "Geological Information and Research", description: "We document and present geological information about Kurdistan, including stratigraphy, geological formations, structural geology, sedimentology, paleontology, mineralogy, hydrogeology, geological maps, rocks, minerals and fossils. We aim to promote scientific knowledge supported by field observations, research and reliable references." },
    { title: "Geological Tools and Equipment", description: "We provide geological tools, field equipment and scientific accessories for geologists, geology students, researchers and educational institutions, helping them prepare for field investigations and geological studies." },
    { title: "Geological Testing and Services", description: "We aim to provide geological testing and analytical services to support geological investigations, academic research, educational projects and practical applications." },
    { title: "Geological Field Trips and Expeditions", description: "We organize geological field trips, educational excursions and scientific expeditions to explore the remarkable geological landscapes of Kurdistan. These activities offer opportunities to observe geological formations, identify rocks and minerals, study geological structures, understand depositional environments and gain practical field experience." },
    { title: "Geological Education and Awareness", description: "We promote geological education through scientific articles, photographs, field observations, educational materials and accessible explanations of geological processes and phenomena." },
  ],
  visionTitle: "Our Vision",
  vision: [
    "Our vision is to establish Geo-Kurdistan as a recognized geological platform and service provider in Iraq and beyond, contributing to geological education, scientific research, professional development and the documentation of Kurdistan's remarkable geological heritage.",
    "We believe that geology is best understood not only through books and laboratories, but also through direct observation and exploration of the natural world.",
  ].join("\n\n"),
  profilesTitle: "Meet the Team",
  profiles: [
    { name: "Mr. Arkan O. Sharazwri", description: "", email: "", link: "" },
    { name: "Miss Baran I. Hussein", description: "", email: "", link: "" },
  ],
  contactTitle: "Contact Geo-Kurdistan",
  contactEmail: "",
  closing: "Geo-Kurdistan — Discovering the Earth, Exploring Kurdistan.",
};

const textFields = [
  "title", "tagline", "introduction", "activitiesTitle", "activitiesIntro", "visionTitle", "vision",
  "profilesTitle", "contactTitle", "contactEmail", "closing",
] as const;

export function isAboutContent(value: unknown): value is AboutContent {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  const hasFields = (entries: unknown, fields: string[]) => Array.isArray(entries) && entries.every(
    (entry: unknown) => entry && typeof entry === "object" && fields.every(
      (key) => typeof (entry as Record<string, unknown>)[key] === "string",
    ),
  );
  return textFields.every((field) => typeof item[field] === "string") &&
    hasFields(item.activities, ["title", "description"]) &&
    hasFields(item.profiles, ["name", "description", "email", "link"]);
}

export type PublishedAbout = { content: AboutContent | null; publishedAt: string | null };

export function isPublishedAbout(value: unknown): value is PublishedAbout {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<PublishedAbout>;
  return (item.content === null || isAboutContent(item.content)) &&
    (item.publishedAt === null || (typeof item.publishedAt === "string" && Number.isFinite(Date.parse(item.publishedAt))));
}
