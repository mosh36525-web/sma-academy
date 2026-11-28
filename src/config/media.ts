export interface ShowcaseItem {
  id: string;
  title: string;
  caption: string;
  imageUrl: string;
  tag: string;
}

export const HERO_IMAGE =
  "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1600&q=80";

export const SHOWCASE_GALLERY: ShowcaseItem[] = [
  {
    id: "g1",
    title: "تدريبات المهارات واللياقة",
    caption: "حصص تدريبية مكثفة بإشراف مدربين معتمدين في حي الروابي",
    imageUrl:
      "https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=1000&q=80",
    tag: "التدريب اليومي",
  },
  {
    id: "g2",
    title: "مباريات ودية وتنافسية",
    caption: "تقييم فني مباشر بعد كل مباراة واستدعاء فوري للقائمة المختارة",
    imageUrl:
      "https://images.unsplash.com/photo-1431324155629-1a6deb1dec8d?auto=format&fit=crop&w=1000&q=80",
    tag: "المباريات",
  },
  {
    id: "g3",
    title: "صناعة جيل ملتزم وموهوب",
    caption: "متابعة شهرية للانضباط والحضور وتكريم نجوم الشهر",
    imageUrl:
      "https://images.unsplash.com/photo-1551958219-acbc608c6377?auto=format&fit=crop&w=1000&q=80",
    tag: "نجوم الأكاديمية",
  },
];
