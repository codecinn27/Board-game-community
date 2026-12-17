import { notFound } from "next/navigation";
import {
  getFormatter,
  getLocale,
  getMessages,
  getTranslations,
} from "next-intl/server";
import { SheetLink } from "@/components/game-sheet/sheet-link";
import { CoverTile } from "@/components/games/cover-tile";
import { LocalTime } from "@/components/time/local-time";
import { Badge } from "@/components/ui/badge";
import { IntlClientProvider } from "@/i18n/intl-client-provider";
import { Link } from "@/i18n/navigation";
import { isAdminRole } from "@/lib/auth/roles";
import { getViewer } from "@/lib/auth/viewer";
import { formatRange } from "@/lib/games/detail";
import { localized } from "@/lib/games/localized";
import { type EditorLists } from "@/lib/games/edit-game";
import {
  EMPTY_REVIEW_PICKS,
  isReviewFiltering,
  parseReviewPicks,
  reviewHref,
  type ReviewPicks,
} from "@/lib/games/review-filter";
import { toSearchParams } from "@/lib/games/shelf-filter";
import {
  getChoiceLists,
  getEditorLists,
  getReviewQueue,
  getUnreviewedForPrompt,
  type ReviewQueue,
  type ReviewRow,
} from "@/lib/games/review";
import {
  parseReviewShown,
  parseReviewTab,
  REVIEW_PAGE_SIZE,
  type ReviewTab,
} from "@/lib/games/review-params";
import { buildTaggingPrompt } from "@/lib/games/tagging-prompt";
import { cn } from "@/lib/utils";
import { type DeleteGameLabels, DeleteGameButton } from "./delete-game-button";
import { EditableRow } from "./editable-row";
import { ReviewButton } from "./review-button";
import { ReviewFilters } from "./review-filters";
import { TaggingPrompt } from "./tagging-prompt";

type ReviewLoaderProps = {
  /** Passed down unread: only this component, inside `Suspense`, awaits it. */
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

/**
 * The Review page body (spec 0013, AC-13 and AC-14). Anyone who is not an
 * active admin gets the not found page. Never cached: it must be live.
 */
export async function ReviewLoader({ searchParams }: ReviewLoaderProps) {
  const viewer = await getViewer();
  if (
    viewer.kind !== "member" ||
    !isAdminRole(viewer.role) ||
    viewer.status !== "active"
  ) {
    notFound();
  }

  // Only the super admin deletes games (spec 0013 amendment, AC-32).
  const canDelete = viewer.role === "super_admin";
  const params = await searchParams;
  const tab = parseReviewTab(params.tab);
  const shown = parseReviewShown(params.shown);
  const [t, messages, locale] = await Promise.all([
    getTranslations("review"),
    getMessages(),
    getLocale(),
  ]);

  let queue: ReviewQueue | null = null;
  let prompt: string | null = null;
  let picks: ReviewPicks = EMPTY_REVIEW_PICKS;
  // Both tabs need the mechanics for the filter (AC-41); only the To review
  // tab's editor needs the members too.
  let lists: EditorLists = {
    feels: [],
    themes: [],
    mechanics: [],
    members: [],
  };
  try {
    lists =
      tab === "todo"
        ? await getEditorLists()
        : { ...(await getChoiceLists()), members: [] };
    picks = parseReviewPicks(
      toSearchParams(params),
      lists.mechanics.map((choice) => choice.slug),
    );
    queue = await getReviewQueue(tab, shown, picks);
  } catch (error) {
    console.error("getReviewQueue failed", error);
  }
  const filtering = isReviewFiltering(picks);
  const mechanicChoices = lists.mechanics.map((choice) => ({
    slug: choice.slug,
    label: localized(choice.nameEn, choice.nameZh, locale),
  }));
  // The AI tagging prompt covers every game still to review, not just this page.
  if (tab === "todo" && queue !== null && queue.rows.length > 0) {
    try {
      prompt = buildTaggingPrompt(await getUnreviewedForPrompt(), lists);
    } catch (error) {
      console.error("getUnreviewedForPrompt failed", error);
    }
  }

  return (
    <>
      <nav aria-label={t("tabs.label")} className="flex gap-2">
        {(["todo", "done"] as const).map((key) => (
          <Link
            key={key}
            // The search and filters stay when the tab changes (AC-42).
            href={reviewHref(key, picks)}
            aria-current={key === tab ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium",
              key === tab
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-background hover:bg-muted",
            )}
          >
            {t(`tabs.${key}`)}
          </Link>
        ))}
      </nav>

      {prompt === null ? null : (
        <TaggingPrompt
          prompt={prompt}
          labels={{
            title: t("prompt.title"),
            hint: t("prompt.hint"),
            copy: t("prompt.copy"),
            copied: t("prompt.copied"),
            copyFailed: t("prompt.copyFailed"),
            field: t("prompt.field"),
          }}
        />
      )}

      {queue === null ? (
        <p role="alert" className="text-destructive">
          {t("error")}
        </p>
      ) : queue.rows.length === 0 && !filtering ? (
        <p className="text-muted-foreground">{t(`empty.${tab}`)}</p>
      ) : (
        // Only the filters, the editor, and the range sliders need strings in
        // the browser.
        <IntlClientProvider
          messages={{
            // `LocalTime` sits inside the rows and needs its own strings.
            common: { time: messages.common.time },
            addGame: {
              form: {
                range: messages.addGame.form.range,
                cover: messages.addGame.form.cover,
              },
            },
            shelf: { filter: messages.shelf.filter },
            review: {
              editor: messages.review.editor,
              filter: messages.review.filter,
            },
          }}
        >
          <ReviewFilters
            tab={tab}
            picks={picks}
            mechanics={mechanicChoices}
            total={queue.total}
          >
            <ul className="flex flex-col divide-y">
              {queue.rows.map((row) => (
                <ReviewItem
                  key={row.id}
                  row={row}
                  tab={tab}
                  lists={lists}
                  canDelete={canDelete}
                />
              ))}
            </ul>
            {queue.total > queue.rows.length ? (
              <Link
                scroll={false}
                href={reviewHref(tab, picks, shown + REVIEW_PAGE_SIZE)}
                className="inline-flex min-h-12 items-center justify-center rounded-lg border px-4 font-medium hover:bg-muted"
              >
                {t("showMore")}
              </Link>
            ) : null}
          </ReviewFilters>
        </IntlClientProvider>
      )}
    </>
  );
}

async function ReviewItem({
  row,
  tab,
  lists,
  canDelete,
}: {
  row: ReviewRow;
  tab: ReviewTab;
  lists: EditorLists;
  canDelete: boolean;
}) {
  const [t, tDelete, format, locale] = await Promise.all([
    getTranslations("review.row"),
    getTranslations("review.delete"),
    getFormatter(),
    getLocale(),
  ]);
  // The Chinese text shows on /zh when it exists (spec 0013, AC-24).
  const shownName = localized(row.name, row.nameZh, locale);
  const shownDescription = localized(
    row.description,
    row.descriptionZh,
    locale,
  );

  function range(min: number | null, max: number | null): string {
    const value = formatRange(min, max);
    if (value.kind === "unknown") return t("unknown");
    if (value.kind === "single") return format.number(value.value);
    return `${format.number(value.min)}–${format.number(value.max)}`;
  }

  const cover = (
    <CoverTile
      sizes="80px"
      name={shownName}
      tint={row.coverTint}
      path={row.coverPath}
      className="size-20 shrink-0 rounded-lg"
    />
  );
  const facts = (
    <>
      <p className="text-sm text-muted-foreground">
        {t("players")}: {range(row.playersMin, row.playersMax)} · {t("minutes")}
        : {range(row.playTimeMin, row.playTimeMax)}
      </p>
      {row.addedVia === "batch" ? (
        <Badge variant="outline" className="self-start">
          {t("viaForm")}
        </Badge>
      ) : null}
      <p className="text-sm break-all text-muted-foreground">
        {t("addedBy", {
          name:
            row.addedBy ??
            (tab === "todo" && row.submittedEmail !== null
              ? t("noAccount", { email: row.submittedEmail })
              : t("unknownMember")),
        })}{" "}
        · <LocalTime value={row.createdAt} />
      </p>
      {tab === "done" && row.reviewedAt !== null ? (
        <p className="text-sm text-muted-foreground">
          {t("reviewedBy", { name: row.reviewedBy ?? t("setAtImport") })} ·{" "}
          <LocalTime value={row.reviewedAt} />
        </p>
      ) : null}
    </>
  );
  // The delete dialog's text, counted here so no messages go to the browser (AC-33).
  let deleteLabels: DeleteGameLabels | null = null;
  if (canDelete) {
    const lost = [
      row.owners.length > 0
        ? tDelete("owners", { count: row.owners.length })
        : null,
      row.ratingCount > 0
        ? tDelete("ratings", { count: row.ratingCount })
        : null,
      row.commentCount > 0
        ? tDelete("comments", { count: row.commentCount })
        : null,
    ].filter((part) => part !== null);
    const body = [
      lost.length > 0
        ? tDelete("goes", {
            list: format.list(lost, { type: "conjunction", style: "long" }),
          })
        : tDelete("nothing"),
      tDelete("alsoGoes"),
      row.coverPath === null ? null : tDelete("cover"),
    ]
      .filter((part) => part !== null)
      .join(locale === "zh" ? "" : " ");
    deleteLabels = {
      button: tDelete("button"),
      title: tDelete("title", { name: shownName }),
      body,
      confirm: tDelete("confirm"),
      cancel: tDelete("cancel"),
      error: tDelete("error"),
    };
  }

  const button = (
    <div className="flex flex-wrap items-start gap-2">
      <ReviewButton
        gameId={row.id}
        mode={tab === "todo" ? "done" : "undo"}
        label={tab === "todo" ? t("looksRight") : t("notReviewed")}
        errorLabel={t("actionError")}
      />
      {deleteLabels === null ? null : (
        <DeleteGameButton gameId={row.id} labels={deleteLabels} />
      )}
    </div>
  );

  // To review: the cover, name, and description open the editor (AC-16).
  if (tab === "todo") {
    return (
      <EditableRow
        game={{
          id: row.id,
          name: row.name,
          nameZh: row.nameZh,
          description: row.description,
          descriptionZh: row.descriptionZh,
          playersMin: row.playersMin,
          playersMax: row.playersMax,
          playTimeMin: row.playTimeMin,
          playTimeMax: row.playTimeMax,
          coverPath: row.coverPath,
          coverTint: row.coverTint,
          feelIds: row.feelIds,
          themeIds: row.themeIds,
          mechanicIds: row.mechanicIds,
          owners: row.owners,
        }}
        lists={lists}
        displayName={shownName}
        displayDescription={shownDescription}
        cover={cover}
        meta={facts}
        actions={button}
        deleteLabels={deleteLabels}
      />
    );
  }

  // Reviewed: no editor; the name keeps its link to the game page.
  return (
    <li className="flex flex-col gap-3 py-4">
      <div className="flex gap-3">
        {cover}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <SheetLink
            card={{
              id: row.id,
              name: shownName,
              coverTint: row.coverTint,
              coverPath: row.coverPath,
              ownerCount: row.owners.length,
              avgRecommendation: null,
            }}
            className="inline-flex min-h-11 items-center self-start font-semibold underline-offset-4 hover:underline"
          >
            {shownName}
          </SheetLink>
          {facts}
        </div>
      </div>
      {shownDescription === null ? null : (
        <p className="line-clamp-3 text-sm break-words">{shownDescription}</p>
      )}
      {button}
    </li>
  );
}
