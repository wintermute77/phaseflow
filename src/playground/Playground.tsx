export function Playground() {
  return (
    <main>
      <header>
        <div className="brand">
          <svg width="36" height="32" viewBox="0 0 36 32" aria-hidden="true">
            <path d="M2 21 10 5m0 22L21 5m-3 22L29 5m-3 22 8-16" />
          </svg>
          Phaseflow
        </div>
        <span className="status">Application ready</span>
      </header>

      <section aria-labelledby="playground-title">
        <p className="milestone">M0 — Project foundation</p>
        <h1 id="playground-title">Developer playground</h1>
        <p>Audio playback will be introduced in M1.</p>
        <svg className="contours" viewBox="0 0 960 180" aria-hidden="true">
          {Array.from({ length: 24 }, (_, i) => (
            <path
              key={i}
              d={`M0 ${90 + i * 2} C280 ${-190 + i * 15} 540 ${440 - i * 18} 960 ${30 + i * 4}`}
            />
          ))}
        </svg>
      </section>
    </main>
  )
}
