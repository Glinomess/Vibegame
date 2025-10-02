describe('Round flows', () => {
  it('plays blitz, fact/myth, timeline and updates scoreboard', () => {
    cy.task('runRoundScenario', null, { timeout: 90000 }).then(({ code, scoreboard }: any) => {
      expect(code).to.be.a('string');
      expect(Array.isArray(scoreboard)).to.be.true;
      const topTeam = scoreboard[0];
      expect(topTeam.score).to.be.greaterThan(0);

      cy.visit(/room//host);
      cy.contains('Игровая комната');
      cy.get('table tbody tr', { timeout: 10000 }).should('have.length.at.least', 2);
      cy.get('table tbody tr').first().should('contain', topTeam.name);
      cy.contains('Players');
    });
  });
});
