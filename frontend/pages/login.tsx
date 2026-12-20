// The real login page (auth-service through the gateway).
// In development only, the old local test login is shown below it. It is never used automatically.
import Head from "next/head";
import AuthForm from "@/components/AuthForm";
import DevLogin from "@/components/DevLogin";
import styles from "@/components/Auth.module.css";

export default function LoginPage() {
  return (
    <div className={styles.auth}>
      <Head>
        <title>Log in · Campus Hub</title>
      </Head>
      <AuthForm mode="login" />
      {/* NODE_ENV is fixed at build time, so this block is removed from production builds */}
      {process.env.NODE_ENV === "development" && <DevLogin />}
    </div>
  );
}
