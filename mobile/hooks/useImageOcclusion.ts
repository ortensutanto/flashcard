// hooks/useImageOcclusion.ts
import { useState, useCallback } from 'react';
import { Alert } from 'react-native';

const BACKEND_URL = 'http://10.20.145.197:3000';

export interface OcclusionBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  label?: string;
}

export interface ImageOcclusionCard {
  id: string;
  deckId: string;
  imageUri: string;
  imageWidth: number;
  imageHeight: number;
  boxes: OcclusionBox[];
  prompt: string;
  createdAt: string;
}

async function uriToBase64(uri: string): Promise<string> {
  console.log('[Step 1] uriToBase64 start, uri:', uri.substring(0, 50));
  if (uri.startsWith('data:')) return uri.split(',')[1];

  const response = await fetch(uri);
  const blob = await response.blob();
  console.log('[Step 1] blob size:', blob.size);

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = reader.result as string;
      const b64 = dataUrl.split(',')[1];
      console.log('[Step 1] base64 length:', b64?.length);
      resolve(b64);
    };
    reader.onerror = (e) => {
      console.log('[Step 1] FileReader error:', e);
      reject(new Error('Gagal membaca file gambar'));
    };
    reader.readAsDataURL(blob);
  });
}

function getMediaType(uri: string): 'image/jpeg' | 'image/png' | 'image/webp' {
  const lower = uri.toLowerCase();
  if (lower.includes('.png')) return 'image/png';
  if (lower.includes('.webp')) return 'image/webp';
  return 'image/jpeg';
}

export function useImageOcclusion() {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateBoxes = useCallback(async (
    imageUri: string,
    prompt: string,
    imageWidth: number,
    imageHeight: number,
  ): Promise<OcclusionBox[]> => {
    setIsGenerating(true);
    setError(null);

    try {
      // Step 1: konversi gambar
      console.log('[Step 1] Converting image to base64...');
      const imageBase64 = await uriToBase64(imageUri);
      const mediaType = getMediaType(imageUri);
      console.log('[Step 1] Done. mediaType:', mediaType);

      // Step 2: test koneksi ke server dulu
      console.log('[Step 2] Testing server connection:', BACKEND_URL);
      try {
        const healthCheck = await fetch(`${BACKEND_URL}/health`, { method: 'GET' });
        const healthData = await healthCheck.json();
        console.log('[Step 2] Health check:', JSON.stringify(healthData));
      } catch (hErr: any) {
        console.log('[Step 2] Health check FAILED:', hErr.message);
        // Tampilkan alert detail
        Alert.alert(
          'Koneksi Gagal',
          `Tidak bisa reach server di:\n${BACKEND_URL}\n\nError: ${hErr.message}\n\nPastikan:\n1. Server jalan (node index.js)\n2. IP sudah benar\n3. app.json sudah ada usesCleartextTraffic:true\n4. Firewall dimatikan`,
        );
        throw hErr;
      }

      // Step 3: kirim ke backend
      console.log('[Step 3] Sending request to /generate-occlusion...');
      const response = await fetch(`${BACKEND_URL}/generate-occlusion`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64, mediaType, prompt, imageWidth, imageHeight }),
      });

      console.log('[Step 3] Response status:', response.status);

      if (!response.ok) {
        const err = await response.json();
        console.log('[Step 3] Error response:', JSON.stringify(err));
        throw new Error(err.error || `Server error ${response.status}`);
      }

      const data = await response.json();
      console.log('[Step 3] Success! boxes count:', data.boxes?.length);
      return data.boxes as OcclusionBox[];

    } catch (err: any) {
      console.log('[generateBoxes] CATCH:', err.message);
      setError(err.message || 'Gagal generate dengan AI');
      throw err;
    } finally {
      setIsGenerating(false);
    }
  }, []);

  const saveCard = useCallback(async (
    card: Omit<ImageOcclusionCard, 'id' | 'createdAt'>
  ): Promise<ImageOcclusionCard> => {
    setIsSaving(true);
    setError(null);
    try {
      await new Promise(r => setTimeout(r, 300));
      const newCard: ImageOcclusionCard = {
        ...card,
        id: Date.now().toString(),
        createdAt: new Date().toISOString(),
      };
      console.log('[saveCard] Saved:', newCard.id);
      return newCard;
    } catch (err: any) {
      setError(err.message || 'Gagal menyimpan');
      throw err;
    } finally {
      setIsSaving(false);
    }
  }, []);

  return {
    generateBoxes,
    saveCard,
    isGenerating,
    isSaving,
    error,
    clearError: () => setError(null),
  };
}
