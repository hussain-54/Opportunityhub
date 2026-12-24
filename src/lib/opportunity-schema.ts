import type { Opportunity } from "@/data/opportunities";
import { absoluteUrl } from "@/lib/site-url";

export function opportunityJsonLd(op: Opportunity, slug: string) {
  const url = absoluteUrl(`/opportunity/${slug}`);
  const category = op.category;
  if (category === "jobs" || category === "graduate-jobs" || category === "remote-jobs") {
    return {
      "@context": "https://schema.org",
      "@type": "JobPosting",
      title: op.title,
      description: op.excerpt,
      datePosted: op.publishedAt,
      validThrough: op.deadline || undefined,
      employmentType: "OTHER",
      hiringOrganization: { "@type": "Organization", name: op.organizer },
      jobLocation: {
        "@type": "Place",
        address: { "@type": "PostalAddress", addressCountry: op.country },
      },
      url,
    };
  }
  if (category === "conferences") {
    return {
      "@context": "https://schema.org",
      "@type": "Event",
      name: op.title,
      description: op.excerpt,
      startDate: op.startDate || op.deadline || undefined,
      eventAttendanceMode: "https://schema.org/MixedEventAttendanceMode",
      location: { "@type": "Place", name: op.country || "Online or multiple locations" },
      organizer: { "@type": "Organization", name: op.organizer },
      url,
    };
  }
  return {
    "@context": "https://schema.org",
    "@type": "EducationalOccupationalProgram",
    name: op.title,
    description: op.excerpt,
    provider: { "@type": "Organization", name: op.organizer },
    url,
    occupationalCategory: category,
  };
}
