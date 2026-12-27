import {
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type PointerEvent,
} from "react";
import { Plus, Sparkles } from "lucide-react";
import { loadImage, MAX_SOURCE_IMAGE_SIZE, MAX_STORED_IMAGE_LENGTH, prepareImage } from "../../../lib/prepareImage";
import {
  BOARD_YEAR,
  type CreateGoalInput,
  type GoalCategory,
  type Goal,
} from "../types/goal";

import { generateSteps, toLines } from "@/lib/generateSteps";

interface GoalFormProps {
  onSubmit: (input: CreateGoalInput) => void;
  onCancel: () => void;
  categories: GoalCategory[];
  initialGoal?: Goal;
  cropAspectRatio: number;
}

const DEFAULT_CROP_ASPECT_RATIO = 2.4;

interface CropDrag {
  pointerId: number;
  startX: number;
  startY: number;
  horizontal: number;
  vertical: number;
  overflowX: number;
  overflowY: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

async function cropImage(
  source: string,
  zoom: number,
  horizontal: number,
  vertical: number,
  aspectRatio: number,
): Promise<string> {
  const image = await loadImage(source);
  const baseWidth = Math.min(
    image.naturalWidth,
    image.naturalHeight * aspectRatio,
  );
  const baseHeight = baseWidth / aspectRatio;
  const sourceWidth = baseWidth / zoom;
  const sourceHeight = baseHeight / zoom;
  const centerX =
    image.naturalWidth / 2 +
    horizontal * ((image.naturalWidth - sourceWidth) / 2);
  const centerY =
    image.naturalHeight / 2 +
    vertical * ((image.naturalHeight - sourceHeight) / 2);
  const left = Math.max(
    0,
    Math.min(image.naturalWidth - sourceWidth, centerX - sourceWidth / 2),
  );
  const top = Math.max(
    0,
    Math.min(image.naturalHeight - sourceHeight, centerY - sourceHeight / 2),
  );

  const canvas = document.createElement("canvas");
  const outputScale = Math.min(
    1,
    1000 / Math.max(sourceWidth, sourceHeight),
  );
  canvas.width = Math.max(1, Math.round(sourceWidth * outputScale));
  canvas.height = Math.max(1, Math.round(sourceHeight * outputScale));
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Impossible de recadrer cette image.");
  }
  context.drawImage(
    image,
    left,
    top,
    sourceWidth,
    sourceHeight,
    0,
    0,
    canvas.width,
    canvas.height,
  );

  const imageData = canvas.toDataURL("image/webp", 0.82);
  if (imageData.length > MAX_STORED_IMAGE_LENGTH) {
    throw new Error(
      "L’image recadrée reste trop volumineuse. Réduis le zoom ou choisis une image plus légère.",
    );
  }
  return imageData;
}

export function GoalForm({
  onSubmit,
  onCancel,
  categories,
  initialGoal,
  cropAspectRatio,
}: GoalFormProps) {
  const [title, setTitle] = useState(initialGoal?.title ?? "");
  const [description, setDescription] = useState(
    initialGoal?.description ?? "",
  );
  const [generatedCount, setGeneratedCount] = useState(
    initialGoal?.generatedStepsCount ?? 0,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const remaining = Math.max(0, 5 - generatedCount);
  const initialImage = initialGoal?.imageUrl ?? "";
  const hasUploadedImage = initialImage.startsWith("data:image/");
  const [imageUrl, setImageUrl] = useState(
    hasUploadedImage ? "" : initialImage,
  );
  const [uploadedImage, setUploadedImage] = useState(
    hasUploadedImage ? initialImage : "",
  );
  const [imageError, setImageError] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [cropZoom, setCropZoom] = useState(initialGoal?.imageCrop?.zoom ?? 1);
  const [cropHorizontal, setCropHorizontal] = useState(
    initialGoal?.imageCrop?.horizontal ?? 0,
  );
  const [cropVertical, setCropVertical] = useState(
    initialGoal?.imageCrop?.vertical ?? 0,
  );
  const cropDrag = useRef<CropDrag | null>(null);
  const [previewDimensions, setPreviewDimensions] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [category, setCategory] = useState<GoalCategory>(
    initialGoal?.category ?? "Personnel",
  );
  const [customCategories, setCustomCategories] = useState<GoalCategory[]>([]);
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategory, setNewCategory] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const [stepsText, setStepsText] = useState(
    initialGoal?.steps.map((step) => step.title).join("\n") ?? "",
  );
  const [deadline, setDeadline] = useState(
    initialGoal?.deadline ?? `${BOARD_YEAR}-12-31`,
  );
  const previewImage = uploadedImage || imageUrl;
  const categoryOptions = [
    ...new Set([
      ...categories,
      ...customCategories,
      ...(initialGoal ? [initialGoal.category] : []),
    ]),
  ];
  const safeCropAspectRatio =
    Number.isFinite(cropAspectRatio) && cropAspectRatio > 0
      ? cropAspectRatio
      : DEFAULT_CROP_ASPECT_RATIO;
  const cropFrameWidth = Math.min(220, 220 * safeCropAspectRatio);
  const cropFrameHeight = cropFrameWidth / safeCropAspectRatio;
  const coverScale = previewDimensions
    ? Math.max(
        cropFrameWidth / previewDimensions.width,
        cropFrameHeight / previewDimensions.height,
      )
    : 1;
  const previewWidth = previewDimensions
    ? previewDimensions.width * coverScale * cropZoom
    : cropFrameWidth;
  const previewHeight = previewDimensions
    ? previewDimensions.height * coverScale * cropZoom
    : cropFrameHeight;
  const previewLeft =
    (cropFrameWidth - previewWidth) * ((cropHorizontal + 1) / 2);
  const previewTop =
    (cropFrameHeight - previewHeight) * ((cropVertical + 1) / 2);

  function handleCropPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!previewImage) return;
    const image = event.currentTarget.querySelector("img");
    if (!image?.naturalWidth || !image.naturalHeight) return;

    const frame = event.currentTarget.getBoundingClientRect();
    const coverScale = Math.max(
      frame.width / image.naturalWidth,
      frame.height / image.naturalHeight,
    );
    const overflowX =
      image.naturalWidth * coverScale * cropZoom - frame.width;
    const overflowY =
      image.naturalHeight * coverScale * cropZoom - frame.height;
    if (overflowX <= 0 && overflowY <= 0) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    cropDrag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      horizontal: cropHorizontal,
      vertical: cropVertical,
      overflowX: Math.max(0, overflowX),
      overflowY: Math.max(0, overflowY),
    };
  }

  function handleCropPointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = cropDrag.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    if (drag.overflowX > 0) {
      setCropHorizontal(
        clamp(
          drag.horizontal -
            ((event.clientX - drag.startX) * 2) / drag.overflowX,
          -1,
          1,
        ),
      );
    }
    if (drag.overflowY > 0) {
      setCropVertical(
        clamp(
          drag.vertical -
            ((event.clientY - drag.startY) * 2) / drag.overflowY,
          -1,
          1,
        ),
      );
    }
  }

  function handleCropPointerEnd(event: PointerEvent<HTMLDivElement>) {
    if (cropDrag.current?.pointerId === event.pointerId) {
      cropDrag.current = null;
    }
  }

  function handleAddCategory() {
    const categoryName = newCategory.trim().replace(/\s+/g, " ");
    if (!categoryName) {
      setCategoryError("Saisis un nom de catégorie.");
      return;
    }

    const existingCategory = categoryOptions.find(
      (item) =>
        item.localeCompare(categoryName, "fr", { sensitivity: "base" }) === 0,
    );
    if (existingCategory) {
      setCategory(existingCategory);
    } else {
      setCustomCategories((current) => [...current, categoryName]);
      setCategory(categoryName);
    }

    setNewCategory("");
    setCategoryError("");
    setIsAddingCategory(false);
  }

  async function handleGenerateSteps() {
    setLoading(true);
    setError("");
    try {
      const { before, after } = await generateSteps({
        type: "goal",
        title,
        description,
        stepsText,
        remaining,
      });
      const added = before.length + after.length;
      if (added === 0) {
        setError("Aucune nouvelle étape proposée.");
        return;
      }
      setStepsText((current) =>
        [...before, ...toLines(current), ...after].join("\n"),
      );
      setGeneratedCount((count) => count + added);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Impossible de générer des étapes.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleImageUpload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setImageError("Choisis un fichier image.");
      input.value = "";
      return;
    }
    if (file.size > MAX_SOURCE_IMAGE_SIZE) {
      setImageError("L’image doit faire 15 Mo maximum.");
      input.value = "";
      return;
    }

    setImageError("");
    setIsUploading(true);
    try {
      const imageData = await prepareImage(file);
      setUploadedImage(imageData);
      setImageUrl("");
      setPreviewDimensions(null);
      setCropZoom(1);
      setCropHorizontal(0);
      setCropVertical(0);
    } catch (error) {
      setImageError(
        error instanceof Error
          ? error.message
          : "Impossible d’importer cette image.",
      );
    } finally {
      setIsUploading(false);
      input.value = "";
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || isUploading || loading) return;
    setImageError("");

    let imageForSubmit: string;
    setIsUploading(true);
    try {
      imageForSubmit = uploadedImage
        ? await cropImage(
            uploadedImage,
            cropZoom,
            cropHorizontal,
            cropVertical,
            safeCropAspectRatio,
          )
        : imageUrl;
    } catch (error) {
      setImageError(
        error instanceof Error
          ? error.message
          : "Impossible de recadrer cette image.",
      );
      setIsUploading(false);
      return;
    }
    setIsUploading(false);

    onSubmit({
      title,
      description,
      imageUrl: imageForSubmit,
      imageCrop:
        imageUrl && !uploadedImage
          ? {
              zoom: cropZoom,
              horizontal: cropHorizontal,
              vertical: cropVertical,
            }
          : undefined,
      category,
      deadline,
      steps: stepsText
        .split("\n")
        .map((step) => step.trim())
        .filter(Boolean),
      generatedStepsCount: generatedCount,
    });
  }

  return (
    <form className="goal-form" onSubmit={handleSubmit}>
      <label>
        Nom de ton objectif *
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Ex. Partir à l'aventure"
          required
          maxLength={70}
        />
      </label>
      <label>
        Description
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Pourquoi cet objectif compte pour toi ?"
          rows={2}
          maxLength={180}
        />
      </label>
      <label>
        Image (URL)
        <input
          type="url"
          value={imageUrl}
          disabled={isUploading}
          onChange={(event) => {
            setImageUrl(event.target.value);
            setUploadedImage("");
            setPreviewDimensions(null);
            setImageError("");
            setCropZoom(1);
            setCropHorizontal(0);
            setCropVertical(0);
          }}
          placeholder="https://..."
        />
        <small>Colle l’URL d’une image pour la recadrer.</small>
      </label>
      <label>
        Importer depuis mon ordinateur
        <input
          type="file"
          accept="image/*"
          onChange={(event) => void handleImageUpload(event)}
          disabled={isUploading}
        />
        <small>
          Image redimensionnée et stockée sur cet appareil (15 Mo max.).
        </small>
      </label>
      {imageError && (
        <p className="image-upload-error" role="alert">
          {imageError}
        </p>
      )}
      {previewImage && (
        <div className="goal-image-preview-wrap">
          <div
            className="goal-crop-frame is-draggable"
            style={{ width: cropFrameWidth, height: cropFrameHeight }}
            onPointerDown={handleCropPointerDown}
            onPointerMove={handleCropPointerMove}
            onPointerUp={handleCropPointerEnd}
            onPointerCancel={handleCropPointerEnd}
          >
            <img
              className="goal-image-preview"
              src={previewImage}
              alt="Aperçu de l’image de l’objectif"
              draggable={false}
              onLoad={(event) =>
                setPreviewDimensions({
                  width: event.currentTarget.naturalWidth,
                  height: event.currentTarget.naturalHeight,
                })
              }
              style={
                previewDimensions
                  ? {
                      position: "absolute",
                      left: previewLeft,
                      top: previewTop,
                      width: previewWidth,
                      height: previewHeight,
                      maxWidth: "none",
                    }
                  : undefined
              }
            />
          </div>
          <p className="goal-crop-hint">
            Le cadre montre la zone visible sur la carte. Fais glisser l’image
            pour la repositionner.
          </p>
          <button
            type="button"
            className="button button--ghost"
            onClick={() => {
              setImageUrl("");
              setUploadedImage("");
              setPreviewDimensions(null);
              setCropZoom(1);
              setCropHorizontal(0);
              setCropVertical(0);
            }}
          >
            Retirer l’image
          </button>
          {previewDimensions && (
            <div className="goal-crop-controls">
              <strong>Recadrer l’image</strong>
              <label>
                Zoom
                <input
                  type="range"
                  min="1"
                  max="3"
                  step="0.01"
                  value={cropZoom}
                  onChange={(event) =>
                    setCropZoom(Number(event.target.value))
                  }
                />
              </label>
              <button
                type="button"
                className="button button--ghost"
                onClick={() => {
                  setCropZoom(1);
                  setCropHorizontal(0);
                  setCropVertical(0);
                }}
              >
                Recentrer l’image
              </button>
            </div>
          )}
        </div>
      )}
      <div className="goal-form-category-field">
        <label htmlFor="goal-category">Catégorie</label>
        <div className="goal-form-category-controls">
          <select
            id="goal-category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            {categoryOptions.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <button
            className="goal-form-add-category"
            type="button"
            onClick={() => {
              setIsAddingCategory((current) => !current);
              setCategoryError("");
            }}
          >
            <Plus size={14} aria-hidden="true" />
            Nouvelle catégorie
          </button>
        </div>
      </div>
      {isAddingCategory && (
        <div className="goal-form-new-category">
          <label htmlFor="goal-new-category">Nom de la catégorie</label>
          <div className="goal-form-new-category-controls">
            <input
              id="goal-new-category"
              value={newCategory}
              onChange={(event) => {
                setNewCategory(event.target.value);
                setCategoryError("");
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  handleAddCategory();
                }
              }}
              placeholder="Ex. Créativité"
              maxLength={32}
              autoFocus
            />
            <button
              className="button button--ghost"
              type="button"
              onClick={handleAddCategory}
            >
              Ajouter
            </button>
          </div>
          {categoryError && (
            <small className="goal-form-category-error" role="alert">
              {categoryError}
            </small>
          )}
        </div>
      )}
      <label>
        Date limite
        <input
          type="date"
          value={deadline}
          min={`${BOARD_YEAR}-01-01`}
          max={`${BOARD_YEAR}-12-31`}
          onChange={(event) => setDeadline(event.target.value)}
          required
        />
        <small>Par défaut, ton objectif est prévu pour décembre {BOARD_YEAR}.</small>
      </label>
      <div className="goal-form-steps-field">
        <div className="goal-form-steps-heading">
          <label htmlFor="goal-steps">Étapes (une par ligne)</label>
          <button
            className="goal-form-generate-steps"
            type="button"
            onClick={() => void handleGenerateSteps()}
            disabled={loading || !title.trim() || remaining === 0}
          >
            <Sparkles size={14} aria-hidden="true" />
            {loading ? "Génération..." : "Générer des étapes"}
            <span>{remaining}/5</span>
          </button>
        </div>
        <textarea
          id="goal-steps"
          value={stepsText}
          onChange={(event) => setStepsText(event.target.value)}
          placeholder={
            "Faire un premier repérage\nDéfinir un plan\nPasser à l’action"
          }
          rows={4}
        />
        {error && (
          <p className="image-upload-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="form-actions">
        <button
          type="button"
          className="button button--ghost"
          onClick={onCancel}
          disabled={isUploading}
        >
          Annuler
        </button>
        <button
          type="submit"
          className="button button--primary"
          disabled={isUploading || loading}
        >
          {isUploading
            ? "Préparation de l’image..."
            : initialGoal
              ? "Enregistrer les modifications"
              : "Créer mon objectif"}
          {!initialGoal && !isUploading && <span>↗</span>}
        </button>
      </div>
    </form>
  );
}