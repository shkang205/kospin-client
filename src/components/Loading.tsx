export default function Loading({ text = "불러오는 중…" }: { text?: string }) {
  return (
    <div className="loading" role="status">
      <span className="spinner" aria-hidden />
      <span>{text}</span>
    </div>
  );
}
