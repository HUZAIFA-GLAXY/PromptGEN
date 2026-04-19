import { useCallback, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Copy, ImagePlus, Loader2, Sparkles, Wand2, X, Check } from "lucide-react";

type Result = {
  prompt: string;
  negative_prompt: string;
  style_tags: string[];
};

const MAX_BYTES = 8 * 1024 * 1024; // 8MB

const fileToDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

const Index = () => {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file.");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("Image is too large. Max 8MB.");
      return;
    }
    const dataUrl = await fileToDataUrl(file);
    setImageUrl(dataUrl);
    setResult(null);
  }, []);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const generate = async () => {
    if (!imageUrl) return;
    setLoading(true);
    setResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("analyze-image", {
        body: { imageDataUrl: imageUrl },
      });
      if (error) {
        const ctx: any = (error as any).context;
        const status = ctx?.status;
        if (status === 429) toast.error("Rate limit reached. Try again in a moment.");
        else if (status === 402) toast.error("AI credits exhausted. Top up in Lovable workspace settings.");
        else toast.error(error.message || "Generation failed.");
        return;
      }
      if ((data as any)?.error) {
        toast.error((data as any).error);
        return;
      }
      setResult(data as Result);
      toast.success("Prompt generated.");
    } catch (e: any) {
      toast.error(e?.message ?? "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const copy = async (text: string, key: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(key);
    toast.success("Copied to clipboard.");
    setTimeout(() => setCopied((c) => (c === key ? null : c)), 1500);
  };

  const reset = () => {
    setImageUrl(null);
    setResult(null);
  };

  return (
    <main className="min-h-screen w-full">
      {/* Header */}
      <header className="container mx-auto flex items-center justify-between py-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-gold shadow-gold">
            <Wand2 className="h-5 w-5 text-primary-foreground" />
          </div>
          <div className="leading-tight">
            <div className="font-display text-2xl">PromptGEN</div>
            <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
              Image → Cinematic Prompt
            </div>
          </div>
        </div>
        <div className="hidden items-center gap-2 text-xs uppercase tracking-[0.2em] text-muted-foreground sm:flex">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          Powered by Lovable AI
        </div>
      </header>

      {/* Hero */}
      <section className="container mx-auto pt-6 pb-12 text-center">
        <h1 className="font-display text-5xl leading-[1.05] sm:text-6xl md:text-7xl">
          Turn any image into a
          <span className="block italic text-gradient-gold">premium AI prompt.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-base text-muted-foreground">
          Drop a picture. Get a cinematic, ready-to-use prompt with a negative prompt and style tags
          — engineered for Midjourney, DALL·E and Stable Diffusion.
        </p>
      </section>

      {/* Main grid */}
      <section className="container mx-auto grid gap-6 pb-24 lg:grid-cols-2">
        {/* Upload card */}
        <Card className="grain relative overflow-hidden border-border/60 bg-gradient-card p-6 shadow-deep">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-2xl">Source Image</h2>
            {imageUrl && (
              <Button variant="ghost" size="sm" onClick={reset} className="text-muted-foreground hover:text-foreground">
                <X className="mr-1 h-4 w-4" /> Clear
              </Button>
            )}
          </div>

          {!imageUrl ? (
            <div
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              className={`group relative flex aspect-[4/3] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-all ${
                dragOver ? "border-primary bg-primary/5 shadow-glow" : "border-border hover:border-primary/60 hover:bg-primary/[0.03]"
              }`}
            >
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-gold shadow-gold transition-transform group-hover:scale-105">
                <ImagePlus className="h-7 w-7 text-primary-foreground" />
              </div>
              <p className="font-display text-2xl">Drop an image here</p>
              <p className="mt-1 text-sm text-muted-foreground">or click to browse · PNG, JPG, WEBP · max 8MB</p>
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
              />
            </div>
          ) : (
            <div className="space-y-4">
              <div className="overflow-hidden rounded-xl border border-border/70 bg-background/60">
                <img src={imageUrl} alt="Uploaded source for prompt generation" className="aspect-[4/3] w-full object-contain" />
              </div>
              <Button
                onClick={generate}
                disabled={loading}
                className="h-12 w-full bg-gradient-gold text-base font-medium text-primary-foreground shadow-gold hover:opacity-95"
              >
                {loading ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Analyzing image…</>
                ) : (
                  <><Sparkles className="mr-2 h-4 w-4" /> Generate PromptGEN</>
                )}
              </Button>
            </div>
          )}
        </Card>

        {/* Result card */}
        <Card className="grain relative overflow-hidden border-border/60 bg-gradient-card p-6 shadow-deep">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-2xl">Generated Output</h2>
            <span className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
              Cinematic · Premium
            </span>
          </div>

          {!result && !loading && (
            <div className="flex aspect-[4/3] flex-col items-center justify-center rounded-xl border border-dashed border-border p-8 text-center">
              <Sparkles className="mb-3 h-7 w-7 text-primary/70" />
              <p className="font-display text-xl text-muted-foreground">Your prompt will appear here</p>
              <p className="mt-1 max-w-xs text-sm text-muted-foreground/80">
                Upload an image and hit generate. We'll deliver a cinematic prompt, negative prompt and style tags.
              </p>
            </div>
          )}

          {loading && (
            <div className="space-y-4">
              <div className="h-32 animate-pulse rounded-xl bg-muted/40" />
              <div className="h-20 animate-pulse rounded-xl bg-muted/40" />
              <div className="h-12 animate-pulse rounded-xl bg-muted/40" />
            </div>
          )}

          {result && (
            <div className="space-y-5">
              <ResultBlock
                label="Prompt"
                value={result.prompt}
                onCopy={() => copy(result.prompt, "prompt")}
                copied={copied === "prompt"}
                tone="primary"
              />
              <ResultBlock
                label="Negative Prompt"
                value={result.negative_prompt}
                onCopy={() => copy(result.negative_prompt, "neg")}
                copied={copied === "neg"}
                tone="muted"
              />
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs uppercase tracking-[0.25em] text-muted-foreground">Style Tags</span>
                  <button
                    onClick={() => copy(result.style_tags.join(", "), "tags")}
                    className="flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-primary"
                  >
                    {copied === "tags" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied === "tags" ? "Copied" : "Copy all"}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {result.style_tags.map((tag) => (
                    <Badge
                      key={tag}
                      variant="outline"
                      className="border-primary/30 bg-primary/5 px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-primary hover:bg-primary/10"
                    >
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          )}
        </Card>
      </section>

      <footer className="container mx-auto pb-10 text-center text-xs uppercase tracking-[0.25em] text-muted-foreground">
        Crafted for creators · PromptGEN
      </footer>
    </main>
  );
};

const ResultBlock = ({
  label,
  value,
  onCopy,
  copied,
  tone,
}: {
  label: string;
  value: string;
  onCopy: () => void;
  copied: boolean;
  tone: "primary" | "muted";
}) => (
  <div>
    <div className="mb-2 flex items-center justify-between">
      <span className="text-xs uppercase tracking-[0.25em] text-muted-foreground">{label}</span>
      <button
        onClick={onCopy}
        className="flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-primary"
      >
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
    <div
      className={`rounded-xl border p-4 text-sm leading-relaxed ${
        tone === "primary"
          ? "border-primary/25 bg-primary/[0.04] text-foreground"
          : "border-border bg-background/40 text-muted-foreground"
      }`}
    >
      {value}
    </div>
  </div>
);

export default Index;
