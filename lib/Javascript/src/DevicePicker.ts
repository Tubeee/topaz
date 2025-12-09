// Simple HTML Device Picker Overlay

export interface Device {
    id: string;
    name?: string;
}

export class DevicePickerUI {
    private overlay: HTMLDivElement;
    private list: HTMLUListElement;
    private devices: Map<string, Device> = new Map();
    private onSelect: (deviceId: string) => void;
    private onCancel: () => void;

    constructor(onSelect: (deviceId: string) => void, onCancel: () => void) {
        this.onSelect = onSelect;
        this.onCancel = onCancel;
        this.overlay = this.createOverlay();
        this.list = this.overlay.querySelector('#topaz-device-list') as HTMLUListElement;
    }

    private createOverlay(): HTMLDivElement {
        const overlay = document.createElement('div');
        overlay.id = 'topaz-device-picker-overlay';
        overlay.style.position = 'fixed';
        overlay.style.top = '0';
        overlay.style.left = '0';
        overlay.style.width = '100%';
        overlay.style.height = '100%';
        overlay.style.backgroundColor = 'rgba(0,0,0,0.5)';
        overlay.style.display = 'none';
        overlay.style.zIndex = '999999';
        overlay.style.justifyContent = 'center';
        overlay.style.alignItems = 'center';
        overlay.style.fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

        const modal = document.createElement('div');
        modal.style.backgroundColor = 'white';
        modal.style.borderRadius = '12px';
        modal.style.padding = '20px';
        modal.style.width = '300px';
        modal.style.maxWidth = '90%';
        modal.style.maxHeight = '80%';
        modal.style.display = 'flex';
        modal.style.flexDirection = 'column';
        modal.style.boxShadow = '0 4px 6px rgba(0,0,0,0.1)';

        const header = document.createElement('div');
        header.style.display = 'flex';
        header.style.justifyContent = 'space-between';
        header.style.alignItems = 'center';
        header.style.marginBottom = '10px';

        const title = document.createElement('h3');
        title.innerText = 'Connect to Bluetooth Device';
        title.style.margin = '0';
        title.style.fontSize = '16px';

        const closeBtn = document.createElement('button');
        closeBtn.innerText = 'Cancel';
        closeBtn.style.background = 'none';
        closeBtn.style.border = 'none';
        closeBtn.style.color = '#007AFF';
        closeBtn.style.cursor = 'pointer';
        closeBtn.style.fontSize = '14px';
        closeBtn.onclick = () => {
            this.hide();
            this.onCancel();
        };

        header.appendChild(title);
        header.appendChild(closeBtn);
        modal.appendChild(header);

        const listContainer = document.createElement('div');
        listContainer.style.flex = '1';
        listContainer.style.overflowY = 'auto';
        listContainer.style.minHeight = '150px';
        listContainer.style.borderTop = '1px solid #eee';

        const list = document.createElement('ul');
        list.id = 'topaz-device-list';
        list.style.listStyle = 'none';
        list.style.padding = '0';
        list.style.margin = '0';
        listContainer.appendChild(list);
        modal.appendChild(listContainer);

        overlay.appendChild(modal);
        document.body.appendChild(overlay);

        return overlay;
    }

    public show() {
        this.devices.clear();
        this.updateList();
        this.overlay.style.display = 'flex';
    }

    public hide() {
        this.overlay.style.display = 'none';
    }

    public addOrUpdateDevice(device: Device) {
        this.devices.set(device.id, device);
        this.updateList();
    }

    private updateList() {
        this.list.innerHTML = '';
        if (this.devices.size === 0) {
            const li = document.createElement('li');
            li.innerText = 'Scanning...';
            li.style.padding = '10px';
            li.style.color = '#888';
            li.style.textAlign = 'center';
            this.list.appendChild(li);
            return;
        }

        this.devices.forEach(device => {
            const li = document.createElement('li');
            li.style.padding = '12px';
            li.style.borderBottom = '1px solid #f0f0f0';
            li.style.cursor = 'pointer';
            li.style.display = 'flex';
            li.style.justifyContent = 'space-between';
            li.style.alignItems = 'center';

            const nameSpan = document.createElement('span');
            nameSpan.innerText = device.name || 'Unknown Device';
            nameSpan.style.fontWeight = '500';

            // Signal strength or ID could go here

            li.appendChild(nameSpan);

            li.onmouseover = () => { li.style.backgroundColor = '#f9f9f9'; };
            li.onmouseout = () => { li.style.backgroundColor = 'white'; };
            li.onclick = () => {
                this.onSelect(device.id);
                this.hide();
            };

            this.list.appendChild(li);
        });
    }
}
