/* eslint-disable @next/next/no-img-element -- The loader reuses the same precompressed 5 KB CSS asset. */
export function LogoLoader({ intro = false }: { intro?: boolean }) {
  return (
    <div
      className={intro ? "logo-loader logo-loader--overlay" : "logo-loader"}
      style={intro ? undefined : { minHeight: "100svh" }}
      role={intro ? undefined : "status"}
      aria-label={intro ? undefined : "Loading BitCode"}
      aria-hidden={intro || undefined}
    >
      <div className="logo-loader__mark">
        {Array.from({ length: 9 }, (_, index) => (
          <span key={index} />
        ))}
        <img
          src="/bitcode-logo.webp"
          alt=""
          width="150"
          height="150"
          className="logo-loader__final"
          fetchPriority="high"
        />
      </div>
      <p>Putting the pieces together</p>
    </div>
  );
}
