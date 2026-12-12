import type { ReactNode } from "react";
import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import { Button } from "./button";

export function Modal({ title, children, close, busy, description }: {
  title: string; children: ReactNode; close: () => void; busy: boolean; description?: string;
}) {
  return <Dialog.Root open onOpenChange={(open) => { if (!open && !busy) close(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="dialog">
        <header className="dialog-heading">
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Close asChild>
            <Button size="icon" variant="ghost" aria-label="Close dialog" disabled={busy}><X size={17} /></Button>
          </Dialog.Close>
        </header>
        <Dialog.Description className={description ? "muted" : "sr-only"}>
          {description ?? title}
        </Dialog.Description>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
