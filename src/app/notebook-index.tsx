import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useNotebook } from '@/notebook/useNotebook';
import { Folio, LeafLink, PageTurn, useLeafSize } from '@/ui/Folio';

export default function NotebookIndex() {
  const { loaded, cards } = useNotebook();
  const { rows: size } = useLeafSize(),
    [offset, setOffset] = useState(0);
  const pages = Math.ceil(cards.length / size),
    page = Math.max(0, Math.min(pages - 1, Math.floor(offset / size)));
  const back = () => (router.canGoBack() ? router.back() : router.replace('/notebook'));
  return (
    <Folio title="Contents" back={back} footer={<PageTurn index={page} count={pages} onChange={(i) => setOffset(i * size)} />}>
      {loaded && (
        <View>
          {cards.slice(page * size, (page + 1) * size).map(({ r }) => (
            <LeafLink key={r.id} label={r.title} onPress={() => router.dismissTo({ pathname: '/notebook', params: { card: r.id } })} />
          ))}
        </View>
      )}
    </Folio>
  );
}
