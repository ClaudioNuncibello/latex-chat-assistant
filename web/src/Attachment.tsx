import { jobUrl } from "./jobs";
import "./Attachment.css";

export function Attachment({ jobId, active }: { jobId: string; active: boolean }) {
  return (
    <div className={active ? "attachment" : "attachment replaced"}>
      <div>documento.pdf</div>
      {active && (
        <div className="attachment-actions">
          <a href={jobUrl(jobId, "pdf")} target="_blank" rel="noopener">
            apri
          </a>
          <a href={jobUrl(jobId, "pdf")} download="documento.pdf">
            scarica PDF
          </a>
          <a href={jobUrl(jobId, "tex")} download="documento.tex">
            scarica .tex
          </a>
        </div>
      )}
    </div>
  );
}
