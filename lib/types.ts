export type Post = {
  id: string;
  user_id: string;
  name: string;
  pitch: string;
  image_url: string;
  caption: string | null;
  hype_count: number;
  boosted_until: string | null;
  created_at: string;
};
