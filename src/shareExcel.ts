import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export async function shareExcel(name: string, content: Uint8Array<ArrayBuffer>) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Partage indisponible sur cet appareil.');
  const file = new File(Paths.cache, name);
  file.write(content);
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    dialogTitle: 'Exporter mes statistiques',
    UTI: 'org.openxmlformats.spreadsheetml.sheet',
  });
}
