import { createFileRoute } from "@tanstack/react-router";

import Header from "~/components/Header";
import Hero from "~/components/Hero";
import Products from "~/components/Products";
import Customers from "~/components/Customers";
import Pricing from "~/components/Pricing";
import CTA from "~/components/CTA";
import Footer from "~/components/Footer";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <Products />
        <Customers />
        <Pricing />
        <CTA />
      </main>
      <Footer />
    </>
  );
}