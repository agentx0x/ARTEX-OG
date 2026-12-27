"use client";

import { useEffect, useRef, useState } from "react";

import { useRouter } from "next/navigation";

import { AlertTriangle, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { auth } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [agreed, setAgreed] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [readToEnd, setReadToEnd] = useState(false);
  const termsBodyRef = useRef<HTMLDivElement>(null);

  // Scroll to the bottom of the terms (including the full display without scrolling) before clicking "Agree".
  function handleTermsScroll() {
    const el = termsBodyRef.current;
    if (!el) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 8) setReadToEnd(true);
  }

  useEffect(() => {
    if (!termsOpen) return;
    // Reset when opening, and handle scenarios where the content is less than one screen and scrolling cannot be triggered.
    setReadToEnd(false);
    const el = termsBodyRef.current;
    if (el && el.scrollHeight <= el.clientHeight + 8) setReadToEnd(true);
  }, [termsOpen]);

  useEffect(() => {
    // After logging in, you can directly enter the main interface (no middleware will perform this jump for you under static export).
    const token = auth.getToken();
    if (token) {
      // localStorage may still have credentials but the cookies are lost. Synchronize first, then initiate a new request.
      // Prevent server-side guards or route caches from redirecting back to the login page that is still in the checking state.
      auth.setToken(token);
      window.location.replace("/function/tasks");
      return;
    }
    api
      .authStatus()
      .then(({ initialized }) => {
        if (!initialized) router.replace("/setup");
      })
      .catch(() => setError("Unable to connect to backend service"))
      .finally(() => setChecking(false));
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!agreed) {
      setError("Please read and agree to the 'Instructions for Use' first");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const { token } = await api.login("ARTEX", password);
      auth.setToken(token);
      window.location.replace("/function/tasks");
    } catch {
      setError("Wrong username or password");
    } finally {
      setLoading(false);
    }
  }

  if (checking) {
    return (
      <div role="status" className="flex min-h-dvh items-center justify-center text-muted-foreground">
        Checking login status...
      </div>
    );
  }

  return (
    <div className="flex h-dvh">
      {/* Left panel */}
      <div className="hidden flex-col items-center justify-center bg-primary p-12 text-center lg:flex lg:w-1/3">
        <div className="relative flex items-center justify-center">
          <div className="absolute size-80 rounded-full border border-primary-foreground/10" />
          <div className="absolute size-60 rounded-full border border-primary-foreground/15" />
          <div className="absolute size-40 rounded-full border border-primary-foreground/20" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="ARTEX" width={160} height={160} className="relative brightness-0 invert" />
        </div>
      </div>

      {/* Right panel */}
      <div className="flex w-full items-center justify-center bg-background p-8 lg:w-2/3">
        <div className="w-full max-w-md space-y-10 py-24 lg:py-32">
          <div className="space-y-4 text-center">
            <h2 className="text-2xl font-medium tracking-tight">Login</h2>
            <p className="mx-auto max-w-xl text-muted-foreground">Welcome back, please enter your password to continue using ARTEX</p>
          </div>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="username">Username</Label>
              <Input id="username" value="ARTEX" readOnly className="bg-muted text-muted-foreground" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Please enter password"
                autoFocus
                autoComplete="current-password"
              />
            </div>
            <div className="flex items-start gap-2">
              <Checkbox
                id="agree-terms"
                checked={agreed}
                onCheckedChange={(v) => setAgreed(v === true)}
                className="mt-0.5"
              />
              <Label htmlFor="agree-terms" className="text-sm font-normal leading-relaxed text-muted-foreground">
                I have read and agree
                <button
                  type="button"
                  onClick={() => setTermsOpen(true)}
                  className="mx-0.5 font-medium text-primary underline-offset-4 hover:underline"
                >
                  "Instructions for Use"
                </button>
              </Label>
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading || !password || !agreed}>
              {loading ? "Login..." : "Login"}
            </Button>
          </form>
        </div>
      </div>

      <Dialog open={termsOpen} onOpenChange={setTermsOpen}>
        <DialogContent className="gap-0 p-0 sm:max-w-2xl">
          <DialogHeader className="flex-row items-center gap-3 border-b px-6 py-4">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <ShieldCheck className="size-5" />
            </div>
            <div className="space-y-0.5">
              <DialogTitle className="text-base">ARTEX Instructions for Use and Disclaimer</DialogTitle>
              <p className="text-xs text-muted-foreground">
                Version v1.0 · Effective date 2026-09-18 · Please read all the following terms in full before logging in
              </p>
            </div>
          </DialogHeader>

          <div
            ref={termsBodyRef}
            onScroll={handleTermsScroll}
            className="max-h-[60vh] space-y-5 overflow-y-auto px-6 py-5 text-sm leading-relaxed text-muted-foreground"
          >
            <p className="rounded-lg border bg-muted/40 p-3 text-foreground/80">
              This "Instructions for Use and Disclaimer" (hereinafter referred to as "this statement") is your relationship with ARTEX
              Agreement between project authors and contributors regarding the use of this software. Please read carefully and fully understand the contents of each clause before use, especially the disclaimers, liability limitations and prohibitive clauses marked in bold or color blocks.
              <span className="font-medium text-foreground">
                {" "}
                Once you download, install, access or use this software in any way, you are deemed to have read, understood and agreed to be bound by all of this statement.
              </span>
            </p>

            <section className="space-y-1.5">
              <h4 className="flex items-center gap-2 font-medium text-foreground">
                <span className="flex size-5 items-center justify-center rounded-md bg-muted text-xs font-semibold text-muted-foreground">
                  1
                </span>
                Article 1 · Definitions and Open Source Licenses
              </h4>
              <p className="pl-7">
                This software (ARTEX) is based on the GNU Affero General Public License
                Open source program released with v3.0 (AGPL-3.0). You are free to use, copy, modify and distribute this software in accordance with this agreement; however, any derivative works (including online services provided to third parties through the network) must also be
                The AGPL-3.0 protocol is open source and the corresponding complete source code is disclosed to users. The complete terms of AGPL-3.0 are contained in the accompanying LICENSE document.
              </p>
            </section>

            <section className="space-y-1.5">
              <h4 className="flex items-center gap-2 font-medium text-foreground">
                <span className="flex size-5 items-center justify-center rounded-md bg-muted text-xs font-semibold text-muted-foreground">
                  2
                </span>
                Article 2 · Scope of authorized use
              </h4>
              <p className="pl-7">
                This software is only for personal study, code research, discussion of security technology principles, and technical verification in a local isolation environment built by you. It is suitable for non-offensive and non-destructive purposes such as learning, academic research, and code review. You may not use the Software for any purpose other than as expressly permitted in this Section.
              </p>
            </section>

            <section className="space-y-2">
              <h4 className="flex items-center gap-2 font-medium text-destructive">
                <span className="flex size-5 items-center justify-center rounded-md bg-destructive/10 text-xs font-semibold text-destructive">
                  3
                </span>
                <AlertTriangle className="size-4" />
                Article 3 · Prohibited Conduct
              </h4>
              <ul className="ml-7 list-decimal space-y-1.5 rounded-lg border border-destructive/20 bg-destructive/5 p-3 pl-8 text-foreground/80 marker:text-destructive/70">
                <li>
                  It is strictly prohibited to initiate scanning, detection, exploitation or attack on any website, online service, or network system owned by others or third parties (whether or not authorized or owned by you);
                </li>
                <li>It is strictly prohibited to use this software for any actual penetration testing, offensive and defensive confrontation, red and blue exercises or production environment;</li>
                <li>It is strictly prohibited to use this software for illegal intrusion, data theft, extortion, denial of service (DoS/DDoS) or any destructive or criminal activities;</li>
                <li>It is strictly prohibited to remove, tamper with or circumvent any copyright, license or security notice information in the software and its output;</li>
                <li>It is strictly prohibited to engage in any behavior that violates the laws, regulations and regulatory requirements of your country or region.</li>
              </ul>
            </section>

            <section className="space-y-1.5">
              <h4 className="flex items-center gap-2 font-medium text-foreground">
                <span className="flex size-5 items-center justify-center rounded-md bg-muted text-xs font-semibold text-muted-foreground">
                  4
                </span>
                Article 4 · Intellectual Property Rights
              </h4>
              <p className="pl-7">
                The copyright and related intellectual property rights of this software belong to the project authors and contributors, and are licensed under AGPL-3.0
                Corresponding rights are granted to you within the scope of the agreement. This Statement does not grant you any other rights, express or implied, except those expressly granted in this Agreement.
              </p>
            </section>

            <section className="space-y-1.5">
              <h4 className="flex items-center gap-2 font-medium text-foreground">
                <span className="flex size-5 items-center justify-center rounded-md bg-muted text-xs font-semibold text-muted-foreground">
                  5
                </span>
                Article 5 · Data and Privacy
              </h4>
              <p className="pl-7">
                This software is a self-deployable open source program. The author does not operate any centralized service, nor will it collect or upload your usage data. You are solely responsible for the legality and security of all data generated, processed or contacted during your use; you are solely responsible for any consequences caused by improper data processing.
              </p>
            </section>

            <section className="space-y-1.5">
              <h4 className="flex items-center gap-2 font-medium text-foreground">
                <span className="flex size-5 items-center justify-center rounded-md bg-muted text-xs font-semibold text-muted-foreground">
                  6
                </span>
                Article 6 · Compliance and Legal Responsibilities
              </h4>
              <p className="pl-7">
                You are responsible for complying with all laws and regulations of the country or region in which you are located regarding network security, data security, personal information protection, computer crime, etc. (in mainland China, this includes but is not limited to the Cybersecurity Law, Data Security Law, Personal Information Protection Law and relevant judicial interpretations).
                <span className="font-medium text-foreground">
                  {" "}
                  All legal responsibilities and consequences arising from your violation of the above laws and regulations or the provisions of this statement shall be borne solely by you and have nothing to do with the authors and contributors of this software.
                </span>
              </p>
            </section>

            <section className="space-y-1.5">
              <h4 className="flex items-center gap-2 font-medium text-foreground">
                <span className="flex size-5 items-center justify-center rounded-md bg-muted text-xs font-semibold text-muted-foreground">
                  7
                </span>
                Article 7 · Disclaimer and Limitation of Liability
              </h4>
              <p className="pl-7">
                This software clicks "Current status (AS IS)"with" existing (AS
                AVAILABLE)" status without warranty of any kind, either express or implied, including, but not limited to, the warranties of merchantability, fitness for a particular purpose, accuracy, and non-infringement. To the maximum extent permitted by applicable law, the authors and contributors of this software are not liable for any direct, indirect, incidental, special or consequential damages arising out of the use or inability to use this software (regardless of improper use), including but not limited to loss of data, system damage, business interruption, lost profits or legal disputes.
              </p>
            </section>

            <section className="space-y-1.5">
              <h4 className="flex items-center gap-2 font-medium text-foreground">
                <span className="flex size-5 items-center justify-center rounded-md bg-muted text-xs font-semibold text-muted-foreground">
                  8
                </span>
                Article 8 · Changes to Terms and Final Interpretation
              </h4>
              <p className="pl-7">
                The author has the right to update this statement from time to time in accordance with laws, regulations or project development needs. The updated version will be released with the project and will be effective from the date of publication; your continued use of this software will be deemed to have accepted the revised terms. To the extent permitted by law, the final interpretation right of this statement belongs to the project author. If any provision of this statement is found to be invalid, the validity of the remaining provisions will not be affected.
              </p>
            </section>
          </div>

          <DialogFooter className="mx-0 mb-0 flex-col items-stretch gap-2 rounded-b-xl px-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              {readToEnd ? "You have viewed all terms" : "Please scroll the terms to the bottom before confirming"}
            </p>
            <DialogClose asChild>
              <Button
                type="button"
                disabled={!readToEnd}
                onClick={() => {
                  setAgreed(true);
                  setError("");
                }}
              >
                I have read and agree to all terms
              </Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
