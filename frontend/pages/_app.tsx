import type { AppProps } from "next/app";
import Head from "next/head";
import Layout from "@/components/Layout";
import "@/styles/globals.css";
import "@/styles/tailwind.css"; // Tailwind utilities (no reset), see the comments inside

export default function App({ Component, pageProps }: AppProps) {
  return (
    <>
      <Head>
        <title>Campus Hub</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#f6f7fb" />
      </Head>
      <Layout>
        <Component {...pageProps} />
      </Layout>
    </>
  );
}
