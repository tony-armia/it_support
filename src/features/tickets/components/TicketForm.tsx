"use client";

import { useState, type FormEvent } from "react";
import { ClientApiError } from "@/features/tickets/api/ticketsApi";
import {
  PRIORITY_OPTIONS,
  type CreateTicketInput,
  type TicketPriority,
} from "@/types/ticket";

interface TicketFormProps {
  onCreateTicket: (input: CreateTicketInput) => Promise<void>;
}

interface FormErrors {
  title?: string;
  description?: string;
  form?: string;
}

export function TicketForm({ onCreateTicket }: TicketFormProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TicketPriority>("medium");
  const [errors, setErrors] = useState<FormErrors>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function validate(nextTitle: string, nextDescription: string): FormErrors {
    const nextErrors: FormErrors = {};
    const trimmedTitle = nextTitle.trim();
    const trimmedDescription = nextDescription.trim();

    if (!trimmedTitle) {
      nextErrors.title = "Title is required.";
    } else if (trimmedTitle.length > 150) {
      nextErrors.title = "Title must be 150 characters or fewer.";
    }

    if (!trimmedDescription) {
      nextErrors.description = "Description is required.";
    } else if (trimmedDescription.length > 2000) {
      nextErrors.description = "Description must be 2000 characters or fewer.";
    }

    return nextErrors;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuccessMessage(null);

    const nextErrors = validate(title, description);
    if (nextErrors.title || nextErrors.description) {
      setErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    setErrors({});

    try {
      await onCreateTicket({
        title: title.trim(),
        description: description.trim(),
        priority,
      });

      setTitle("");
      setDescription("");
      setPriority("medium");
      setSuccessMessage("Ticket created successfully.");
    } catch (error) {
      if (error instanceof ClientApiError) {
        setErrors({
          title: error.fieldErrors?.title,
          description: error.fieldErrors?.description,
          form: error.message,
        });
      } else {
        setErrors({
          form: "Could not submit ticket. Please try again.",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleTitleChange(value: string) {
    setTitle(value);
    setSuccessMessage(null);
    if (errors.title && value.trim()) {
      setErrors((prev) => ({ ...prev, title: undefined }));
    }
  }

  function handleDescriptionChange(value: string) {
    setDescription(value);
    setSuccessMessage(null);
    if (errors.description && value.trim()) {
      setErrors((prev) => ({ ...prev, description: undefined }));
    }
  }

  return (
    <section className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="text-base font-semibold">Create Ticket</h2>
      <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
        Submit an IT support request saved directly to PostgreSQL.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
        <div>
          <label
            htmlFor="ticket-title"
            className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
          >
            Title <span className="text-red-600 dark:text-red-400">*</span>
          </label>
          <input
            id="ticket-title"
            name="title"
            type="text"
            value={title}
            onChange={(event) => handleTitleChange(event.target.value)}
            placeholder="e.g., VPN disconnects on macOS"
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? "ticket-title-error" : undefined}
            className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-500 dark:focus:ring-zinc-800"
          />
          {errors.title && (
            <p
              id="ticket-title-error"
              role="alert"
              className="mt-1 text-xs text-red-600 dark:text-red-400"
            >
              {errors.title}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="ticket-description"
            className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
          >
            Description{" "}
            <span className="text-red-600 dark:text-red-400">*</span>
          </label>
          <textarea
            id="ticket-description"
            name="description"
            rows={4}
            value={description}
            onChange={(event) => handleDescriptionChange(event.target.value)}
            placeholder="Describe the issue, affected device, and any error messages."
            aria-invalid={Boolean(errors.description)}
            aria-describedby={
              errors.description ? "ticket-description-error" : undefined
            }
            className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-500 dark:focus:ring-zinc-800"
          />
          {errors.description && (
            <p
              id="ticket-description-error"
              role="alert"
              className="mt-1 text-xs text-red-600 dark:text-red-400"
            >
              {errors.description}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="ticket-priority"
            className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
          >
            Priority
          </label>
          <select
            id="ticket-priority"
            name="priority"
            value={priority}
            onChange={(event) =>
              setPriority(event.target.value as TicketPriority)
            }
            className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-500 dark:focus:ring-zinc-800"
          >
            {PRIORITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {errors.form && (
          <p
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
          >
            {errors.form}
          </p>
        )}

        {successMessage && (
          <p
            role="status"
            className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
          >
            {successMessage}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          {isSubmitting ? "Submitting..." : "Submit Ticket"}
        </button>
      </form>
    </section>
  );
}
