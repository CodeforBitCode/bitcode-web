import { learningPaths, siteConfig } from "@/data/site";
import { siteUrl } from "@/data/site-url";

export function StructuredData() {
  const organization = {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    "@id": `${siteUrl}/#organization`,
    name: siteConfig.businessName,
    alternateName: siteConfig.name,
    url: siteUrl,
    logo: `${siteUrl}/icon.png`,
    description: siteConfig.description,
    email: siteConfig.email,
    telephone: `+${siteConfig.phoneRaw}`,
    founder: {
      "@type": "Person",
      name: siteConfig.founder,
    },
  };

  return <JsonLd value={organization} />;
}

export function CourseData() {
  const courses = learningPaths.map(({ title, subtitle, points }) => ({
    "@context": "https://schema.org",
    "@type": "Course",
    name: title,
    description: subtitle,
    teaches: points,
    provider: { "@id": `${siteUrl}/#organization` },
  }));
  return <JsonLd value={courses} />;
}

function JsonLd({ value }: { value: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(value).replace(/</g, "\\u003c"),
      }}
    />
  );
}
