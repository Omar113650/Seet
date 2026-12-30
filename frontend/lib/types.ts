export type MarketCode = "EG" | "SA" | "AE";

export type Brief = {
  vertical?: string;
  idea: string;
  name: string;
  market: MarketCode;
  dialect: "egyptian" | "saudi" | "msa";
  styles: string[];
  colors: string[];
  timezone?: string;
};

export type PaletteColor = { role: string; name: string; hex: string };

export type Dna = {
  names: { ar: string; en: string; meaning: string }[];
  chosen: number;
  tagline_ar: string;
  tagline_en: string;
  positioning: string;
  audience: string;
  personality: string[];
  tone: string;
  voice_do: string[];
  voice_dont: string[];
  palette: PaletteColor[];
  font_ar: string;
  font_en: string;
  icon: string;
  logo_url?: string | null; // the client's own logo, transparent background
  mark_url?: string | null; // the symbol alone, for small round or square badges
  pillars: { name: string; share: number }[];
};

export type Brand = {
  id: string; name: string; brief: Brief; dna: Dna | null; created_at: string;
  discovery: Discovery; strategy: Strategy | null; style?: StyleKit | null;
};

export type Question = { id: string; label: string; type: "text" | "textarea" | "select" | "multi" | "url"; options?: string[]; required?: boolean };
export type Section = { id: string; title: string; questions: Question[] };
export type Answers = Record<string, string | string[]>;
export type Followup = { question: string; why: string; answer: string };
export type Discovery = { answers?: Answers; followups?: Followup[]; website_url?: string; website_text?: string; website_error?: string };

type Kpi = { name: string; target: string; why?: string };
export type Strategy = {
  summary: string; currency: string; created_at: string;
  diagnosis: { strengths: string[]; weaknesses: string[]; opportunities: string[]; threats: string[] };
  positioning: { statement: string; usp: string[]; proof_points: string[] };
  personas: { name: string; age: string; description: string; pains: string[]; motivations: string[]; objections: string[]; where: string[]; message: string }[];
  channels: { platform: string; role: string; priority: "high" | "medium" | "low"; posts_per_week: number; formats: string[]; why: string }[];
  content_pillars: { name: string; share: number; goal: string; examples: string[] }[];
  offers: { title: string; description: string; when: string }[];
  budget: { monthly_total: number; note: string; split: { item: string; pct: number; note: string }[] };
  roadmap: { phase: string; goal: string; actions: string[]; kpis: Kpi[] }[];
  quick_wins: string[]; kpis: Kpi[];
  risks: { risk: string; mitigation: string }[];
  competitors: { name: string; their_strength: string; our_angle: string }[];
  last_report_update?: { month: string; note: string; applied_at: string };
};

export type Layout = "photo_overlay" | "photo_split" | "bold" | "offer" | "minimal" | "quote"
  | "poster" | "arch" | "editorial" | "spec" | "stage" | "collage" | "price" | "ticket" | "typewall" | "dispatch" | "folio" | `car_${string}` | `product_${string}`;

export type DesignVariant = {
  id: string; mode: "template" | "ai"; layout?: Layout; bg_url?: string | null; image_url?: string | null;
  cuts?: PostDesign["cuts"]; ratio?: PostDesign["ratio"];
  score: number | null; verdict: "pass" | "warn" | "fail" | "unchecked"; notes: string[];
};
export type StyleRef = { id: string; kind: "own" | "competitor" | "product"; url: string; note: string; source: string; cut_url?: string };
export type StyleKit = {
  refs?: StyleRef[];
  profile?: { summary: string; do: string[]; avoid: string[]; gap: string; templates: Layout[]; at: string } | null;
};

export type PostDesign = {
  subheadline?: string;
  badge?: string;
  layout?: Layout;
  facts?: { label: string; value: string; at?: [number, number] }[]; // at: where on the product the fact is, if known
  cuts?: { url: string; label?: string }[]; // product photos with the background removed, best first
  focus?: [number, number]; // the detail to magnify, as a share of the product's width and height
  ratio?: "1:1" | "4:5" | "9:16";
  mode?: "template" | "ai"; // which of the two the owner picked
  ai_design_url?: string | null;
  variants?: DesignVariant[];
  visual_prompt?: string;
  photo_query?: string;
  photo_credit?: { name: string; url: string; source: string };
  plan?: { local_at: string; platforms: string[] };
  reel?: Reel;
  studio?: "montage" | "photo" | "talk";
  trend_id?: string;
};

export type QualityCheckItem = { ok: boolean; note: string };
export type QualityReview = {
  score: number;
  verdict: "pass" | "warn" | "fail";
  checks: {
    dialect: QualityCheckItem;
    claims: QualityCheckItem;
    rights: QualityCheckItem;
  };
  design?: { score: number; verdict: "pass" | "warn" | "fail"; notes: string[] };
  fixes: string[];
  suggested_headline?: string;
  suggested_caption?: string;
  checked_at: string;
};

export type ReelScene = {
  text: string; sub: string; voice: string; photo_query?: string; visual_prompt?: string;
  bg_url: string | null; clip_url?: string | null; credit?: { name: string; url: string; source: string } | null;
};
export type Talk = {
  topic: string; own: boolean; seconds: number; hook: string; lines: string[]; cta: string; broll: string[]; words: number; read_seconds: number;
};
export type Reel = {
  voice: string; music: string; music_url?: string | null; scenes: ReelScene[]; outro_voice: string;
  style?: "photo" | "montage"; rhythm?: "calm" | "fast" | "cinematic"; captions?: boolean; seconds?: number;
  talk?: Talk; raw?: { url: string; bytes: number; at: string }[];
  duration?: number; rendered_at?: string;
};

export type PostStatus = "draft" | "scheduled" | "publishing" | "published" | "failed";

export type Post = {
  id: string;
  brand_id: string;
  month: string;
  day: number;
  time: string;
  format: "post" | "reel" | "story";
  pillar: string;
  occasion: string;
  headline: string;
  caption: string;
  hashtags: string[];
  cta: string;
  template: number;
  design: PostDesign;
  bg_url: string | null;
  quality_review?: QualityReview | null;
  metrics: Record<string, Record<string, number>>;
  metrics_at: string | null;
  approved: boolean;
  image_url: string | null;
  video_url: string | null;
  status: PostStatus;
  scheduled_at: string | null;
  platforms: string[];
  publish_results: Record<string, { ok: boolean; id?: string; error?: string }>;
  error: string;
};

export type Trend = {
  id: string;
  brand_id: string;
  market: string;
  title: string;
  summary: string;
  angle: string;
  hook: string;
  caption: string;
  hashtags: string[];
  format: "post" | "reel" | "story";
  category: string;
  relevance: number;
  expires_at: string;
  status: "active" | "used" | "dismissed";
  post_id: string | null;
  created_at: string;
};

export type MonthlyReport = {
  id: string;
  brand_id: string;
  month: string;
  summary: string;
  stats: {
    month?: string;
    total_posts: number;
    approved: number;
    scheduled: number;
    published: number;
    failed: number;
    quality_checked?: number;
    by_format?: Record<string, number>;
    by_pillar?: Record<string, number>;
    engagement?: { likes: number; comments: number; shares: number; reach: number };
    ad_campaigns?: number;
    ad_budget_planned?: number;
  };
  kpi_progress: { name: string; target: string; actual: string; status: string }[];
  wins: string[];
  gaps: string[];
  recommendations: string[];
  strategy_updates: { summary_note?: string; new_quick_wins?: string[] };
  applied_to_strategy: boolean;
  created_at: string;
};

export type Job = { id: string; kind: string; status: "queued" | "running" | "done" | "failed"; result: any; error: string };

export type Me = {
  id: string;
  email: string;
  name: string;
  is_admin: boolean;
  company: { id: string; name: string; monthly_ai_budget_usd: number };
};

export type SocialAccount = { id: string; provider: string; platform: string; name: string; external_id: string };

export type AdPlan = {
  campaign_name?: string;
  daily_budget?: number;
  target_url?: string;
  image_data_url?: string;
  placements?: Record<string, boolean>;
  objective: string;
  budget: number;
  currency: string;
  days: number;
  platforms: string[];
  audience: { age: string; gender: string; locations: string[]; interests: string[] };
  split: { platform: string; pct: number; why: string; amount: number; daily: number }[];
  ads: { platform: string; headline: string; primary_text: string; cta: string }[];
  kpis: string[];
  tips: string[];
};

export type Campaign = {
  id: string;
  brand_id: string;
  objective: string;
  budget: number;
  currency: string;
  days: number;
  platforms: string[];
  plan: AdPlan;
  status: "draft" | "ready" | "created_paused" | "active" | "failed";
  external_ids: Record<string, string>;
  error: string;
};

export type Vertical = { id: string; label: string; icon: string; pitch: string };
