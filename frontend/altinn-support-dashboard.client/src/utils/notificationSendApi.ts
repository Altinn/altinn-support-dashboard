import { authorizedPost, getBaseUrl } from "./utils";
import {
    NotificationSendRequest,
    NotificationSendSmsRequest,
    NotificationSendResponse
} from "../models/notificationSendModels";

export type SendTestEmailArgs = {
    environment: string;
    request: NotificationSendRequest;
};

export type SendTestSmsArgs = {
    environment: string;
    request: NotificationSendSmsRequest;
};

const postTestNotification = async (
    environment: string,
    channel: "email" | "sms",
    request: NotificationSendRequest | NotificationSendSmsRequest
): Promise<NotificationSendResponse> => {
    const res = await authorizedPost(
        `${getBaseUrl(environment)}/notification-send/${channel}`,
        request
    );

    if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message ?? `Request failed (${res.status})`);
    }

    return res.json();
} 

export const sendTestEmail = ({ environment, request }: SendTestEmailArgs) =>
        postTestNotification(environment, "email", request);

export const sendTestSms = ({ environment, request }: SendTestSmsArgs) =>
        postTestNotification(environment, "sms", request);