import Head from "next/head";
import AuthForm from "@/components/AuthForm";
import styles from "@/components/Auth.module.css";

export default function RegisterPage() {
  return (
    <div className={styles.auth}>
      <Head>
        <title>Create account · Campus Hub</title>
      </Head>
      <AuthForm mode="register" />
    </div>
  );
}
