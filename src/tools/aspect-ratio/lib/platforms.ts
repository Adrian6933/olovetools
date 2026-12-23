export interface Placement { key: string; w: number; h: number }
/** Recommended sizes. Brand names stay as they are; the placement is a `plat_*` key. */
export const PLATFORMS: Array<{ brand: string; items: Placement[] }> = [
  { brand: 'Instagram', items: [{ key: 'plat_portrait', w: 1080, h: 1350 }, { key: 'plat_stories', w: 1080, h: 1920 }, { key: 'plat_square', w: 1080, h: 1080 }] },
  { brand: 'TikTok', items: [{ key: 'plat_video', w: 1080, h: 1920 }] },
  { brand: 'YouTube', items: [{ key: 'plat_video', w: 1920, h: 1080 }, { key: 'plat_shorts', w: 1080, h: 1920 }, { key: 'plat_thumbnail', w: 1280, h: 720 }, { key: 'plat_banner', w: 2560, h: 1440 }] },
  { brand: 'Facebook', items: [{ key: 'plat_link', w: 1200, h: 630 }, { key: 'plat_cover', w: 851, h: 315 }] },
  { brand: 'X', items: [{ key: 'plat_image', w: 1600, h: 900 }, { key: 'plat_header', w: 1500, h: 500 }] },
  { brand: 'LinkedIn', items: [{ key: 'plat_link', w: 1200, h: 627 }, { key: 'plat_banner', w: 1584, h: 396 }] },
  { brand: 'Pinterest', items: [{ key: 'plat_pin', w: 1000, h: 1500 }] },
  { brand: 'Twitch', items: [{ key: 'plat_banner', w: 1200, h: 480 }] },
  { brand: 'Open Graph', items: [{ key: 'plat_link', w: 1200, h: 630 }] },
  { brand: 'Full HD', items: [{ key: 'plat_screen', w: 1920, h: 1080 }] },
  { brand: '4K UHD', items: [{ key: 'plat_screen', w: 3840, h: 2160 }] },
];
