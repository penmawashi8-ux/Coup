import type { Metadata } from "next";
import { Zen_Kaku_Gothic_New, Zen_Maru_Gothic } from "next/font/google";
import "./globals.css";
import VersionBanner from "@/components/VersionBanner";
import HandoffBridge from "@/components/HandoffBridge";

// 日本語フォントは文字の範囲ごとに百個以上に分かれていて、先読みすると開くたびに
// 全部（2書体で359個）を取りに行き、画面が出るまで数秒かかる。使う文字のぶんだけにする。
// 本文・UI
const bodyFont = Zen_Kaku_Gothic_New({
  variable: "--font-body",
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  preload: false,
});

// 見出し・ゲーム名。本文と役割を分ける
const headFont = Zen_Maru_Gothic({
  variable: "--font-head",
  weight: ["700", "900"],
  subsets: ["latin"],
  preload: false,
});

// 公開ドメイン。vercel.app のURLを入れると canonical と og:url が
// 実際に配信しているホストと食い違うため、カスタムドメインを使う。
const BASE_URL = 'https://bouryaku.boardgamecat.com';

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  title: {
    default: '謀略 | ブラフ × 心理戦カードゲーム',
    template: '%s | 謀略',
  },
  description:
    '将軍・刺客・海賊・忍者・女王の5キャラで読み合うブラフカードゲーム。嘘をつき、見破り、最後の1人になれ。2〜6人対応。CPU対戦・オンライン対戦が無料で遊べる。',
  keywords: ['謀略', 'ブラフゲーム', 'カードゲーム', 'Coup', '心理戦', 'オンラインゲーム', 'CPU対戦', 'ボードゲーム'],
  openGraph: {
    type: 'website',
    url: BASE_URL,
    siteName: '謀略',
    title: '謀略 | ブラフ × 心理戦カードゲーム',
    description:
      '将軍・刺客・海賊・忍者・女王の5キャラで読み合うブラフカードゲーム。嘘をつき、見破り、最後の1人になれ。CPU対戦・オンライン対戦が無料で遊べる。',
    locale: 'ja_JP',
  },
  twitter: {
    card: 'summary_large_image',
    title: '謀略 | ブラフ × 心理戦カードゲーム',
    description: '将軍・刺客・海賊・忍者・女王の5キャラで読み合うブラフカードゲーム。CPU対戦・オンライン対戦が無料で遊べる。',
  },
  // このサブドメインはゲーム本体で、クローラーが読める本文がほとんどない
  // （サーバー側描画のテキストは十数文字）。審査対象ドメイン boardgamecat.com に
  // 本文のないページを並べることになり、AdSense の
  // 「screens without publisher-content」に当たるため検索インデックスから外す。
  // 説明文を持つ正規のページは https://boardgamecat.com/games/coup 側。
  // follow は残し、トップへ戻るリンクの評価は渡す。
  robots: {
    index: false,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ja"
      className={`${bodyFont.variable} ${headFont.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/*
          ボドゲ広場の /games/coup は、このアプリを iframe で埋め込んだうえで
          親ページ側に「謀略」の見出しを出している。枠の中でも同じ見出しを
          出すと二重になるので、枠の中にいるときだけ目印を付けて隠す。
          本文より先に実行させて、一瞬見えてから消えるのを防いでいる。
          （別ドメインからの埋め込みでは window.top を読むと例外になるので、
            その場合も「枠の中」として扱う）
        */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(window.self!==window.top)document.documentElement.setAttribute('data-embed','1')}catch(e){document.documentElement.setAttribute('data-embed','1')}",
          }}
        />
        {children}
        <VersionBanner />
        <HandoffBridge />
      </body>
    </html>
  );
}
