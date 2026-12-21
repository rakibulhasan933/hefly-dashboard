"use client";

import * as React from "react";
import { Loader2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AdminApiError, adminApiFetch } from "@/lib/api";

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;

export function ImageUploader({
  folder,
  value,
  onChange,
  label = "Image",
}: {
  folder: "products" | "categories" | "banners" | "misc";
  value: string;
  onChange: (url: string) => void;
  label?: string;
}) {
  const inputId = React.useId();
  const [uploading, setUploading] = React.useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!(ALLOWED_TYPES as readonly string[]).includes(file.type)) {
      toast.error("Only JPG, PNG, WebP, or AVIF images are allowed.");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      toast.error("Image must be 4 MB or smaller.");
      return;
    }

    setUploading(true);
    try {
      const dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Could not read file"));
        reader.readAsDataURL(file);
      });

      const uploaded = await adminApiFetch<{
        objectKey: string;
        publicUrl: string;
      }>("/uploads/direct", {
        method: "POST",
        body: JSON.stringify({
          folder,
          fileName: file.name,
          contentType: file.type,
          dataBase64,
        }),
      });

      onChange(uploaded.publicUrl);
      toast.success("Image uploaded to UploadThing.");
    } catch (err) {
      const apiErr = err instanceof AdminApiError ? err : null;
      toast.error(
        apiErr?.message ||
          "Upload failed. Paste an image URL or check UPLOADTHING_TOKEN.",
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2 border border-border bg-background/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider">
          {label}
        </span>

        <div className="flex items-center gap-2">
          <label
            htmlFor={inputId}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-primary bg-primary px-3 text-xs font-bold uppercase text-primary-foreground hover:bg-primary/90"
          >
            {uploading ? (
              <Loader2 className="size-3.5 animate-spin" strokeWidth={2} />
            ) : (
              <Upload className="size-3.5" strokeWidth={1.9} />
            )}
            <span>{uploading ? "Uploading..." : "Upload Image"}</span>
          </label>
          <input
            id={inputId}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            disabled={uploading}
            onChange={handleFile}
            className="sr-only"
          />

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onChange("/demo/jacket-placeholder.webp")}
          >
            Use Demo Image
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://...ufs.sh/... or /demo/..."
        />
        {value && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Clear image URL"
            onClick={() => onChange("")}
          >
            <X className="size-4" strokeWidth={1.9} />
          </Button>
        )}
      </div>

      {value && (
        <div className="flex items-center gap-3 pt-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value}
            alt="Upload preview"
            className="size-16 border border-border bg-white object-cover"
          />
          <span className="truncate text-[11px] text-muted-foreground">
            {value}
          </span>
        </div>
      )}
    </div>
  );
}
