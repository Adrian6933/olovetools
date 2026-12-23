export interface Chart { systems: string[]; rows: string[][]; start: number }
const t = (s: string) => s.trim().split('\n').map(l => l.trim().split(/\s+/));
/** The usual charts. Brands differ by half a size, so centimetres are always there to check. */
export const CHARTS = {
  womenShoes: { systems: ['EU', 'US', 'UK', 'cm'], start: 5, rows: t('35.5 5 2.5 22\n36 5.5 3 22.5\n36.5 6 3.5 23\n37.5 6.5 4 23.5\n38 7 4.5 24\n38.5 7.5 5 24.5\n39 8 5.5 25\n40 8.5 6 25.5\n40.5 9 6.5 26\n41 9.5 7 26.5\n42 10 7.5 27\n42.5 10.5 8 27.5\n43 11 8.5 28') },
  menShoes: { systems: ['EU', 'US', 'UK', 'cm'], start: 7, rows: t('38.5 6 5.5 24\n39 6.5 6 24.5\n40 7 6 25\n40.5 7.5 6.5 25.5\n41 8 7 26\n42 8.5 7.5 26.5\n42.5 9 8 27\n43 9.5 8.5 27.5\n44 10 9 28\n44.5 10.5 9.5 28.5\n45 11 10 29\n45.5 11.5 10.5 29.5\n46 12 11 30\n47.5 13 12 31\n48.5 14 13 32') },
  kidShoes: { systems: ['EU', 'US', 'UK', 'cm'], start: 4, rows: t('21 5C 4.5 11\n22 6C 5.5 12\n23.5 7C 6.5 13\n25 8C 7.5 14\n26 9C 8.5 15\n27 10C 9.5 16\n28 11C 10.5 17\n29.5 12C 11.5 18\n31 13C 12.5 19\n32 1Y 13.5 20\n33.5 2Y 1.5 21\n35 3Y 2.5 22\n36 4Y 3.5 23') },
  womenClothes: { systems: ['ES / FR', 'DE', 'IT', 'UK', 'US', 'JP', 'S-M-L'], start: 3, rows: t('32 30 36 4 0 3 XXS\n34 32 38 6 2 5 XS\n36 34 40 8 4 7 S\n38 36 42 10 6 9 S\n40 38 44 12 8 11 M\n42 40 46 14 10 13 M\n44 42 48 16 12 15 L\n46 44 50 18 14 17 L\n48 46 52 20 16 19 XL\n50 48 54 22 18 21 XL') },
  menClothes: { systems: ['EU', 'UK / US', 'S-M-L', 'cm'], start: 2, rows: t('44 34 XS 86-89\n46 36 S 90-93\n48 38 M 94-97\n50 40 M 98-101\n52 42 L 102-105\n54 44 XL 106-109\n56 46 XXL 110-113\n58 48 3XL 114-117') },
  rings: { systems: ['EU / ISO', 'US', 'UK', 'mm'], start: 4, rows: t('44 3 F 14.0\n46.5 4 H 14.9\n49 5 J½ 15.7\n51.5 6 L½ 16.5\n54 7 N½ 17.3\n57 8 P½ 18.2\n59.5 9 R½ 19.0\n62 10 T½ 19.8\n64.5 11 V½ 20.6\n67 12 X½ 21.4\n69.5 13 Z+1 22.2') },
} satisfies Record<string, Chart>;
export type ChartId = keyof typeof CHARTS;
