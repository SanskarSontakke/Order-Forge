import * as tf from '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';

// Define types locally to avoid complex type imports if they aren't perfectly resolved
export interface DetectedObject {
  bbox: [number, number, number, number];
  class: string;
  score: number;
}

class ObjectDetectionService {
  private model: cocoSsd.ObjectDetection | null = null;
  private isLoading = false;
  private loadingPromise: Promise<void> | null = null;

  async load() {
    if (this.model) return;
    if (this.loadingPromise) return this.loadingPromise;

    this.isLoading = true;
    this.loadingPromise = (async () => {
      try {
        await tf.ready();
        // Load the model. This triggers a download of the model weights.
        this.model = await cocoSsd.load();
        console.log("Object detection model loaded");
      } catch (error) {
        console.error("Failed to load object detection model:", error);
        throw error;
      } finally {
        this.isLoading = false;
      }
    })();

    return this.loadingPromise;
  }

  async detect(imageElement: HTMLImageElement): Promise<DetectedObject[]> {
    if (!this.model) {
      await this.load();
    }

    if (!this.model) {
      throw new Error("Model failed to load");
    }

    // Run detection
    const predictions = await this.model.detect(imageElement);
    return predictions;
  }
}

export const objectDetectionService = new ObjectDetectionService();