import "./style.css";
import { cmd, loadAppSettings, Project } from "./api";
import { applySettings, DEFAULT_SETTINGS } from "./logic";
import { isPreviewMode } from "./previewMock";
import { startLog } from "./views/log";
import { renderProject } from "./views/project";
import { renderStart } from "./views/start";

void startLog();

const root = document.getElementById("app")!;
const openProject = (p: Project, initialTab?: string) => {
  void cmd("save_project", { project: p }).catch(() => undefined);
  return renderProject(root, p, showStart, initialTab);
};
const showStart = () => renderStart(root, (p) => void openProject(p));

void loadAppSettings().catch(() => DEFAULT_SETTINGS).then(async (s) => {
  const params = isPreviewMode() ? new URLSearchParams(window.location.search) : null;
  const themeOverride = params?.get("theme");
  const langOverride = params?.get("lang");
  applySettings({
    ...s,
    ...(themeOverride === "light" || themeOverride === "dark" ? { theme: themeOverride } : {}),
    ...(langOverride === "en" || langOverride === "de" ? { language: langOverride } : {}),
  });
  const openId = params?.get("open");
  if (openId) {
    const projects = await cmd<Project[]>("list_projects").catch(() => [] as Project[]);
    const found = projects.find((p) => p.id === openId) ?? projects[0];
    if (found) {
      await openProject(found, params?.get("tab") ?? undefined);
      return;
    }
  }
  await showStart();
});
