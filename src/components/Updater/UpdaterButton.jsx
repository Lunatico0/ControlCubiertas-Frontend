// Botón del sidebar que abre el modal de actualizaciones (solo desktop).
// Ceñido al diseño: mismo lenguaje que el toggle de tema del sidebar.
const UpdaterButton = ({ current, bip, onClick, compact = true }) => (
  <button
    onClick={onClick}
    className={`relative flex w-full items-center rounded-[var(--r-md)] ${compact ? "flex-col gap-[3px] px-0.5 py-[7px] lg:flex-row lg:gap-[11px] lg:px-3 lg:py-[10px]" : "gap-[11px] px-3 py-[10px]"}`}
    style={{ border: "1px solid var(--bd)", background: "var(--elev)", color: "var(--tx-3)" }}
  >
    <span className="relative inline-flex h-5 w-5 flex-none items-center" style={{ color: "var(--ink-lime)" }}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2" />
        <path d="M12 12v9" />
        <path d="m8.5 17.5 3.5 3.5 3.5-3.5" />
      </svg>
      {bip && (
        <span
          className="absolute"
          style={{ top: -2, right: -3, width: 9, height: 9, borderRadius: "50%", background: "var(--st-red)", border: "2px solid var(--elev)" }}
        />
      )}
    </span>
    <span className={`font-medium ${compact ? "text-[11px] leading-none tracking-tight lg:text-[13px] lg:leading-normal lg:tracking-normal" : "text-[13px]"}`} style={{ color: "var(--tx-2)" }}>
      Actualizar
    </span>
    <span className={`ml-auto text-[12.5px] ${compact ? "hidden lg:inline" : ""}`} style={{ fontFamily: "var(--font-mono)", color: "var(--tx-6)" }}>
      v{current}
    </span>
  </button>
)

export default UpdaterButton
