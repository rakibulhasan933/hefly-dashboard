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
const MAX_UPLOAD_BYTES = 200 * 1024 * 1024;

export function ImageUploader({
  folder,
  value,
  onChange,
  label = "Image",
}: {
  folder: "products" | "categories" | "banners" | "brand" | "misc";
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
    if (file.size > MAX_UPLOAD_BYTES) {
      toast.error("Image must be 200 MB or smaller.");
      return;
    }

    setUploading(true);
    try {
      const signed = await adminApiFetch<{
        uploadUrl: string;
        uploadMethod: "PUT" | "POST";
        uploadBody: "form" | "raw";
        objectKey: string;
        publicUrl: string;
      }>("/uploads/signed-url", {
        method: "POST",
        body: JSON.stringify({
          folder,
          contentType: file.type,
          maxSizeBytes: MAX_UPLOAD_BYTES,
        }),
      });

      const body =
        signed.uploadBody === "form"
          ? (() => {
              const formData = new FormData();
              formData.append("file", file);
              return formData;
            })()
          : file;
      const storageResponse = await fetch(signed.uploadUrl, {
        method: signed.uploadMethod,
        body,
      });
      if (!storageResponse.ok) {
        throw new Error("Storage upload failed");
      }

      onChange(signed.publicUrl);
      toast.success("Image uploaded successfully.");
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
    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-700">{label}</span>

        <div className="flex items-center gap-2">
          <label
            htmlFor={inputId}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-700"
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
            className="size-16 rounded-xl border border-slate-200 bg-white object-cover"
          />
          <span className="truncate text-[11px] text-slate-500">{value}</span>
        </div>
      )}
    </div>
  );
}
