import type { GetServerSideProps } from "next";

// The home page just opens the cafeteria
export const getServerSideProps: GetServerSideProps = async () => ({
  redirect: { destination: "/cafeteria/about", permanent: false },
});

export default function Home() {
  return null;
}
