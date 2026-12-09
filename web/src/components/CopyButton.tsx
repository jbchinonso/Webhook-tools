import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { Button } from './ui/Button';

export function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <Button
      type="button"
      variant="secondary"
      className="px-2.5 py-1.5 text-xs"
      icon={copied ? <Check size={14} /> : <Copy size={14} />}
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
    >
      {copied ? 'Copied' : 'Copy'}
    </Button>
  );
}
