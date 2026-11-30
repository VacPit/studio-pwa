import { Link } from "react-router-dom";

export function NotFound() {
  return (
    <main className="center-page">
      <h1>Студия не найдена</h1>
      <p>Проверьте ссылку. Для образца откройте /s/demo-detailing/</p>
      <Link className="btn primary" to="/s/demo-detailing/">Открыть образец</Link>
    </main>
  );
}
