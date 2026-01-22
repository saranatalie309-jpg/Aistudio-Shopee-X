
export enum ImageCategory {
  COVER = 'COVER',
  INFOGRAPHIC = 'INFOGRAPHIC',
  CLOSE_UP = 'CLOSE_UP',
  LIFESTYLE_A = 'LIFESTYLE_A',
  LIFESTYLE_B = 'LIFESTYLE_B',
  LIFESTYLE_C = 'LIFESTYLE_C',
  SIZE_CHART = 'SIZE_CHART',
  SOCIAL_PROOF = 'SOCIAL_PROOF',
  TUTORIAL = 'TUTORIAL'
}

export interface ImageStyle {
  id: string;
  name: string;
  description: string;
}

export interface ProductData {
  name: string;
  description: string;
  images: string[];
  features: string[];
}

export interface GeneratedImage {
  id: string;
  category: ImageCategory;
  url: string;
  prompt: string;
  status: 'idle' | 'generating' | 'completed' | 'error';
}

export const IMAGE_CATEGORIES_METADATA: Record<ImageCategory, { title: string; desc: string; order: number }> = {
  [ImageCategory.COVER]: { title: 'ภาพปก (Cover)', desc: 'Alibaba/AliExpress/Etsy Style', order: 1 },
  [ImageCategory.INFOGRAPHIC]: { title: 'จุดเด่น (Infographic)', desc: '3-5 key features', order: 2 },
  [ImageCategory.CLOSE_UP]: { title: 'รายละเอียด (Close-up)', desc: 'Zoom textures/materials', order: 3 },
  [ImageCategory.LIFESTYLE_A]: { title: 'การใช้งานจริง A (Home)', desc: 'Indoor / Cozy setting', order: 4 },
  [ImageCategory.LIFESTYLE_B]: { title: 'การใช้งานจริง B (Outdoor)', desc: 'Nature / Outside setting', order: 5 },
  [ImageCategory.LIFESTYLE_C]: { title: 'การใช้งานจริง C (Professional)', desc: 'Office / Urban setting', order: 6 },
  [ImageCategory.SIZE_CHART]: { title: 'ขนาด/สเปก (Size Chart)', desc: 'Comparison/Scale', order: 7 },
  [ImageCategory.SOCIAL_PROOF]: { title: 'รีวิว (Social Proof)', desc: 'Customer satisfaction', order: 8 },
  [ImageCategory.TUTORIAL]: { title: 'วิธีใช้งาน (Tutorial)', desc: 'How to use / Gifts', order: 9 },
};
