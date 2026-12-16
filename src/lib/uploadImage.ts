import { authFetch } from './firebase.ts';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export async function uploadAdminImage(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('Only JPEG, PNG, or WEBP images are supported.');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('Image must be 4MB or smaller.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  const res = await authFetch('/api/admin/upload', {
    method: 'POST',
    body: JSON.stringify({ dataUrl }),
  });

  const data = await res.json();
  if (!res.ok || !data?.imageUrl) {
    throw new Error(data?.error || 'Image upload failed.');
  }

  return data.imageUrl as string;
}
