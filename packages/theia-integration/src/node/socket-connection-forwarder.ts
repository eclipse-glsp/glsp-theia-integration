/********************************************************************************
 * Copyright (c) 2022-2026 STMicroelectronics and others.
 *
 * This program and the accompanying materials are made available under the
 * terms of the Eclipse Public License v. 2.0 which is available at
 * http://www.eclipse.org/legal/epl-2.0.
 *
 * This Source Code may also be made available under the following Secondary
 * Licenses when the conditions for such availability set forth in the Eclipse
 * Public License v. 2.0 are satisfied: GNU General Public License, version 2
 * with the GNU Classpath Exception which is available at
 * https://www.gnu.org/software/classpath/license.html.
 *
 * SPDX-License-Identifier: EPL-2.0 OR GPL-2.0 WITH Classpath-exception-2.0
 ********************************************************************************/
import { Channel, Disposable, DisposableCollection, MessageProvider } from '@theia/core';
import { Socket } from 'net';
import {
    createMessageConnection,
    Message,
    MessageConnection,
    MessageReader,
    MessageWriter,
    SocketMessageReader,
    SocketMessageWriter
} from 'vscode-jsonrpc/node';
/**
 * Creates a new {@link MessageConnection} on top of a given socket and forwards messages from service channel to this connection.
 * Disposing it, which closing the channel does, destroys the socket only once the writes queued before are out.
 * The forwarding stops right away, since the channel multiplexer routes by id and a channel reopened on the same
 * path would get the old server's messages.
 */
export class SocketConnectionForwarder implements Disposable {
    protected toDispose = new DisposableCollection();
    /** The last write to the socket. The writer runs its writes one at a time, so this one settles last. */
    protected lastWrite: Promise<void> = Promise.resolve();
    /** How long {@link dispose} waits for the queued writes, so a server that stops reading cannot hold the socket open. */
    protected flushTimeoutMs = 10_000;
    protected disposing = false;
    protected readonly connection: MessageConnection;

    constructor(
        protected readonly channel: Channel,
        protected readonly socket: Socket
    ) {
        const reader = new SocketMessageReader(socket);
        const writer = new SocketMessageWriter(socket);
        const connection = (this.connection = this.createMessageConnection(reader, writer));
        this.toDispose.pushAll([
            connection.onClose(() => socket.destroy()),
            reader.listen(message => this.writeMessage(message)),
            this.channel.onMessage(msgProvider => {
                const message = this.decodeMessage(msgProvider);
                // A failed write means the socket is gone, which the connection's close reports
                this.lastWrite = writer.write(message).catch(() => undefined);
            }),
            this.channel.onClose(() => this.close(false)),
            connection.onClose(() => this.channel.close())
        ]);
    }

    protected createMessageConnection(reader: MessageReader, writer: MessageWriter): MessageConnection {
        return createMessageConnection(reader, writer);
    }

    protected decodeMessage(msgProvider: MessageProvider): Message {
        const buffer = msgProvider().readBytes();
        return JSON.parse(new TextDecoder().decode(buffer));
    }

    protected writeMessage(message: Message): void {
        const writeBuffer = this.channel.getWriteBuffer();
        writeBuffer.writeBytes(Buffer.from(JSON.stringify(message, undefined, 0)));
        writeBuffer.commit();
    }

    dispose(): void {
        this.close(true);
    }

    protected close(closeChannel: boolean): void {
        if (this.disposing) {
            return;
        }
        this.disposing = true;
        this.toDispose.dispose();
        if (closeChannel) {
            this.channel.close();
        }
        this.flushWrites().then(() => this.connection.dispose());
    }

    protected async flushWrites(): Promise<void> {
        let timer: NodeJS.Timeout | undefined;
        const timeout = new Promise<void>(resolve => (timer = setTimeout(resolve, this.flushTimeoutMs)));
        await Promise.race([this.lastWrite, timeout]);
        clearTimeout(timer);
    }
}
