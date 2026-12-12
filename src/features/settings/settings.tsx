import { useRef } from "react";
import { Download, Layers, Moon, Sun, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select";
import { crossColorOptions, type CrossColor } from "@/features/visualization/cross-color";

export type Theme = "dark" | "light";
export const fontSizes = ["13", "14", "15", "16", "17", "18"] as const;
export type FontSize = (typeof fontSizes)[number];
export const defaultFontSize: FontSize = "14";
const fontOptions = fontSizes.map((value) => ({
  value,
  label: value === defaultFontSize ? `${value} px (default)` : `${value} px`,
}));

export function SettingsView({ theme, setTheme, fontSize, setFontSize, crossColor, setCrossColor, onImport, onExport, onExamples, busy }: {
  theme: Theme; setTheme: (theme: Theme) => void;
  fontSize: FontSize; setFontSize: (size: FontSize) => void; onImport: (file: File) => void;
  crossColor: CrossColor; setCrossColor: (color: CrossColor) => void;
  onExport: () => void; onExamples: () => void; busy: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  return <div className="settings-content">
    <section className="settings-section">
      <h2>Visualization</h2>
      <div className="settings-row"><div><strong>Bottom cross color</strong>
        <p>Orient 3×3 visualizations with this color on the bottom.</p></div>
        <SelectField label="Bottom cross color" value={crossColor} options={crossColorOptions} onChange={setCrossColor} />
      </div>
    </section>
    <section className="settings-section">
      <h2>Appearance</h2>
      <div className="settings-row"><div><strong>Theme</strong><p>Choose your workspace colors.</p></div>
        <div className="inline-actions">
          <Button size="sm" variant={theme === "dark" ? "default" : "outline"} aria-pressed={theme === "dark"}
            onClick={() => setTheme("dark")}><Moon size={15} /> Dark</Button>
          <Button size="sm" variant={theme === "light" ? "default" : "outline"} aria-pressed={theme === "light"}
            onClick={() => setTheme("light")}><Sun size={15} /> Light</Button>
        </div>
      </div>
      <div className="settings-row">
        <strong>Font size</strong>
        <SelectField label="Font size" value={fontSize} options={fontOptions} onChange={setFontSize} />
      </div>
    </section>
    <section className="settings-section">
      <h2>Collection</h2>
      <div className="settings-row"><div><strong>Import collection</strong><p>Add a copy of the puzzles and algorithms in a JSON backup.</p></div>
        <Button variant="outline" disabled={busy} onClick={() => input.current?.click()}><Upload size={15} /> Import JSON</Button>
        <input ref={input} type="file" accept=".json,application/json" hidden onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onImport(file);
        }} />
      </div>
      <div className="settings-row"><div><strong>Export collection</strong><p>Save a versioned JSON backup to your Downloads folder.</p></div>
        <Button variant="outline" disabled={busy} onClick={onExport}><Download size={15} /> Export JSON</Button>
      </div>
      <div className="settings-row"><div><strong>Example collection</strong><p>Add a 3×3 CFOP puzzle with five practice cases.</p></div>
        <Button variant="outline" disabled={busy} onClick={onExamples}><Layers size={15} /> Add examples</Button>
      </div>
    </section>
  </div>;
}
