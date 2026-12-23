export function KeduLine({ children }) {
  return (
    <span className="ilseong-kedu-line">
      {children}<span aria-hidden="true">{children}</span>
    </span>
  );
}

export default function SectionTitle({ id, label, lead, children, compact = false, rise = true }) {
  return (
    <h2
      className={compact ? "ilseong-heading ilseong-heading--compact" : "ilseong-heading"}
      id={id}
      data-rise={rise ? "" : undefined}
    >
      {label && <span className="ilseong-heading__label">{label}</span>}
      {lead && <span className="ilseong-heading__lead">{lead}</span>}
      {children}
    </h2>
  );
}
