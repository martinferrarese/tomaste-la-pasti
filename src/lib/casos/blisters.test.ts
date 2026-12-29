import { describe, expect, it } from 'vitest';
import { RepoEnMemoria } from '@/test/repo-en-memoria';
import { empezarBlister } from './blisters';

const ahora = new Date('2027-04-03T20:00:00-03:00');

describe('empezarBlister', () => {
  it('crea el blister y repetirlo no duplica', async () => {
    const repo = new RepoEnMemoria();
    repo.inicios = ['2027-03-07'];
    expect(await empezarBlister(repo, '2027-04-04', ahora)).toBeNull();
    expect(await empezarBlister(repo, '2027-04-04', ahora)).toBeNull();
    expect(repo.inicios).toEqual(['2027-03-07', '2027-04-04']);
  });

  it('no guarda nada si la fecha no es válida', async () => {
    const repo = new RepoEnMemoria();
    repo.inicios = ['2027-03-07'];
    expect(await empezarBlister(repo, '2027-03-20', ahora)).toMatch(/anterior/);
    expect(repo.inicios).toEqual(['2027-03-07']);
  });
});
