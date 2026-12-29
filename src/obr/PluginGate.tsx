import { useEffect, useState, type ReactNode } from "react";
import OBR, { type Theme } from "@owlbear-rodeo/sdk";

/** 把 Owlbear Rodeo 的主题色同步到 CSS 变量 */
function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.dataset.theme = theme.mode === "DARK" ? "dark" : "light";
  root.style.setProperty("--text", theme.text.primary);
  root.style.setProperty("--text-secondary", theme.text.secondary);
  root.style.setProperty("--text-disabled", theme.text.disabled);
  root.style.setProperty("--primary", theme.primary.main);
  root.style.setProperty("--primary-contrast", theme.primary.contrastText);
}

/** 等 Owlbear Rodeo 就绪后才渲染子组件 */
export function PluginGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (OBR.isAvailable) {
      OBR.onReady(() => setReady(true));
    }
  }, []);

  useEffect(() => {
    if (!ready) {
      return;
    }
    OBR.theme.getTheme().then(applyTheme);
    return OBR.theme.onChange(applyTheme);
  }, [ready]);

  if (!OBR.isAvailable) {
    return (
      <p className="notice">
        这是 Owlbear Rodeo 的扩展页面，请在 Owlbear Rodeo 中添加扩展后打开。
      </p>
    );
  }

  if (ready) {
    return <>{children}</>;
  } else {
    return null;
  }
}
