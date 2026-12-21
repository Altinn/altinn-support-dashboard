import { useMemo, useState } from "react";
import { useSendTestEmail, useSendTestSms } from "../hooks/hooks";
import { useAuthDetails } from "../hooks/azureAuthHooks";
import { AuthUtils } from "../utils/authUtils";
import { useAppStore } from "../stores/Appstore";
import { NotificationSendResponse } from "../models/notificationSendModels";
import { Alert, Button, Heading, Paragraph, ToggleGroup } from "@digdir/designsystemet-react";
import { TestFlaskIcon } from "@navikt/aksel-icons";
import MessageInputField from "../components/Correspondence/MessageInputField";
import ResponseStatusCode from "../components/Correspondence/ResponseStatusCode";
import NotificationSendSummary from "../components/NotificationSend/NotificationSendSummary";
import CorrespondenceResponseField from "../components/Correspondence/CorrespondenceResponseField";
import classes from "./styles/CorrespondencePage.module.css";

type Channel = "email" | "sms";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Rough check only: the backend validates with libphonenumber (like Notifications) and returns 400 if Notifications would reject the number
const PHONE_CHARS_REGEX = /^\+?[\d\s]+$/;
const MIN_PHONE_DIGITS = 8;
const isPlausiblePhoneNumber = (value: string) => 
    PHONE_CHARS_REGEX.test(value) && value.replace(/\D/g, "").length >= MIN_PHONE_DIGITS;
const MESSAGE_BODY = "Dette er en varslingstest fra Altinn.\nDenne meldingen kan ikke besvares.";

const CHANNELS = {
    email: {
        // Same key as before, so a stored email response still loads after this change
        storageKey: "notifSendResponse",
        heading: "Send test e-post",
        label: "E-postadresse",
        invalidText: "Ugyldig e-postadresse",
        isValid: (value: string) => EMAIL_REGEX.test(value),
        subject: "Varslingstest Altinn" as string | undefined,
        warning: "Du kommer til å sende denne mailen til en ekte mottaker hvis mailen eksisterer",
        buttonText: "Send e-post",
        successTitle: "E-post bestilt",
    },
    sms: {
        storageKey: "notifSendSmsResponse",
        heading: "Send test SMS",
        label: "Mobilnummer",
        invalidText: "Ugyldig mobilnummer",
        isValid: isPlausiblePhoneNumber,
        subject: undefined as string | undefined,
        warning: "Du kommer til å sende denne SMS-en til en ekte mottaker hvis nummeret eksisterer",
        buttonText: "Send SMS",
        successTitle: "SMS bestilt",
    },
};

const CHANNEL_STORAGE_KEY = "notifSendChannel";

// Anything other than "sms" (missing or edited by hand) falls back to email
const loadStoredChannel = (): Channel =>
    sessionStorage.getItem(CHANNEL_STORAGE_KEY) === "sms" ? "sms" : "email";

// A bad stored value must never stop the page from loading
const loadStoredResponse = (channel: Channel): NotificationSendResponse | undefined => {
    const key = CHANNELS[channel].storageKey;
    const item = sessionStorage.getItem(key);
    if (!item) return undefined;

    try {
        const parsed = JSON.parse(item);
        // Valid JSON can still be an old or unexpected shape
        if (typeof parsed?.statusCode === "number") {
            return parsed;
        }
    } catch {
        // Malformed JSON, handled below
    }

    sessionStorage.removeItem(key);
    return undefined;
};

export const NotificationSendPage = () => {
    const emailPost = useSendTestEmail();
    const smsPost = useSendTestSms();
    const environment = useAppStore((state) => state.environment);
    const authDetails = useAuthDetails();
    // SMS is Core.Internal only (the backend returns 403 otherwise).
    // hasRole returns true while the roles are loading, so wait for them before offering SMS
    const canSendSms = !authDetails.isLoading && AuthUtils.hasInternalCoreRoles(authDetails.data);

    const [channel, setChannel] = useState<Channel>(loadStoredChannel);
    // A user without SMS access can still have "sms" stored from an earlier visit
    const activeChannel: Channel = canSendSms ? channel : "email";
    const config = CHANNELS[activeChannel];

    // The recipient (email or phone number) is personal data, so it is never stored.
    const [recipient, setRecipient] = useState<string>("");

    const [response, setResponse] = useState<NotificationSendResponse | undefined>(
        () => loadStoredResponse(channel)
    );
    // Don't show a stored SMS response under email after falling back
    const shownResponse = activeChannel === channel ? response : undefined;

    // One key per intended send. Reused when trying again after an error,
    // so Notifications doesn't send the same message twice
    const [idempotencyId, setIdempotencyId] = useState<string>(() => crypto.randomUUID());

    const recipientError = useMemo(
        () =>
            recipient && !config.isValid(recipient.trim())
                ? config.invalidText
                : undefined,
        [recipient, config]
    );

    const isPending = emailPost.isPending || smsPost.isPending;
    const isDisabled = !recipient || !!recipientError || isPending;

    const handleChannelChange = (value: string) => {
        const next = value as Channel;
        setChannel(next);
        sessionStorage.setItem(CHANNEL_STORAGE_KEY, next);
        // Don't carry an email address over into the phone field or the other way round
        setRecipient("");
        setIdempotencyId(crypto.randomUUID());
        setResponse(loadStoredResponse(next));
    };

    const handleSend = async () => {
        if (isDisabled) return;
        const value = recipient.trim();

        try {
            const result =
                activeChannel === "email"
                    ? await emailPost.mutateAsync({
                          environment,
                          request: { emailAddress: value, idempotencyId },
                      })
                    : await smsPost.mutateAsync({
                          environment,
                          request: { phoneNumber: value, idempotencyId },
                      });

            setResponse(result);
            // requestBody contains the recipient – keep it in memory only
            sessionStorage.setItem(
                config.storageKey,
                JSON.stringify({ ...result, requestBody: "" })
            );

            // Sent: the next click is a new deliberate send
            if (result.result) {
                setIdempotencyId(crypto.randomUUID());
            }
        } catch {
            // Keep the key, so retrying returns the original order if it was accepted
        }
    };

    return (
        <div>
            <Heading className={classes.heading} level={1} data-size="sm">
                {config.heading}
                <TestFlaskIcon />
            </Heading>

            <div className={classes.container}>
                <div className={classes.formContainer}>
                    {/* Email is the only channel without SMS access, so there is nothing to choose */}
                    {canSendSms && (
                        <ToggleGroup
                            value={channel}
                            data-toggle-group="Varslingskanal"
                            onChange={handleChannelChange}
                            data-size="sm"
                        >
                            {/* Locked while sending, so the result can't end up under the other channel */}
                            <ToggleGroup.Item value="email" disabled={isPending}>E-post</ToggleGroup.Item>
                            <ToggleGroup.Item value="sms" disabled={isPending}>SMS</ToggleGroup.Item>
                        </ToggleGroup>
                    )}

                    <MessageInputField
                        className={classes.messageField}
                        labelText={config.label}
                        multiline={false}
                        value={recipient}
                        onChange={(value) => {
                            setRecipient(value);
                            setIdempotencyId(crypto.randomUUID());
                        }}
                    />
                    {recipientError && <Alert data-color="danger">{recipientError}</Alert>}

                    <div>
                        {config.subject && (
                            <>
                                <Paragraph><strong>Meldingstittel:</strong></Paragraph>
                                <Paragraph>{config.subject}</Paragraph>
                            </>
                        )}

                        <Paragraph><strong>Meldingstekst:</strong></Paragraph>
                        <Paragraph style={{ whiteSpace: "pre-line" }}>{MESSAGE_BODY}</Paragraph>
                    </div>

                    <Alert data-color="warning">{config.warning}</Alert>

                    <Button onClick={handleSend} disabled={isDisabled}>
                        {config.buttonText}
                    </Button>
                </div>

                <div className={classes.responseContainer}>
                    {shownResponse && (
                        <div>
                            <ResponseStatusCode statuscode={shownResponse.statusCode} />
                            <NotificationSendSummary
                                response={shownResponse}
                                successTitle={config.successTitle}
                            />
                            <CorrespondenceResponseField responseData={shownResponse} />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
